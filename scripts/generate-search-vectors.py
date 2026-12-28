#!/usr/bin/env python3
"""Generate EmbeddingGemma document vectors locally for the search index."""

import argparse
import json
import multiprocessing
import os
from pathlib import Path
import queue
import sys
import tempfile
import time
import traceback

DEFAULT_MODEL = "google/embeddinggemma-2"
DIMENSION = 256
FORMAT_VERSION = 2
INDEX_VERSION = 5
DEFAULT_MAX_INPUT_TOKENS = 256
DEFAULT_CHUNK_TOKENS = 192
DEFAULT_OVERLAP_TOKENS = 24
DEFAULT_TOKENIZER_WORKERS = min(4, max(1, os.cpu_count() or 2))
PROGRESS_INTERVAL_PERCENT = 5
_TOKENIZER = None


def format_duration(seconds):
    if seconds < 0:
        return "--"
    rounded = int(seconds + 0.999)
    hours, remainder = divmod(rounded, 3600)
    minutes, remaining_seconds = divmod(remainder, 60)
    if hours:
        return f"{hours}h {minutes}m"
    if minutes:
        return f"{minutes}m {remaining_seconds}s"
    return f"{remaining_seconds}s"


class ProgressReporter:
    def __init__(
        self,
        label,
        total,
        unit,
        terminal_update_every_call=False,
    ):
        self.label = label
        self.total = max(1, total)
        self.unit = unit
        self.terminal_update_every_call = terminal_update_every_call
        self.started_at = time.perf_counter()
        self.last_percent = -PROGRESS_INTERVAL_PERCENT

    def update(self, done, detail=""):
        percent = min(100, int(done * 100 / self.total))
        if (
            done < self.total
            and not sys.stdout.isatty()
            and percent < self.last_percent + PROGRESS_INTERVAL_PERCENT
        ):
            return
        if (
            not self.terminal_update_every_call
            and percent == self.last_percent
            and done < self.total
        ):
            return
        self.last_percent = percent
        elapsed = time.perf_counter() - self.started_at
        rate = done / elapsed if elapsed > 0 else 0
        eta = (
            format_duration((self.total - done) / rate)
            if rate > 0 and done < self.total
            else "0s"
        )
        suffix = f"; {detail}" if detail else ""
        message = (
            f"{self.label}: {percent}% ({done:,}/{self.total:,} {self.unit}; "
            f"{rate:.1f} {self.unit}/s; ETA {eta}{suffix})"
        )
        if sys.stdout.isatty():
            print(f"\r{message:<120}", end="", flush=True)
            if done >= self.total:
                print(flush=True)
        else:
            print(f"[progress] {message}", flush=True)


def parse_args():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--documents", required=True, type=Path)
    parser.add_argument("--output", required=True, type=Path)
    parser.add_argument("--batch-size", type=int, default=32)
    parser.add_argument(
        "--max-input-tokens",
        type=int,
        default=DEFAULT_MAX_INPUT_TOKENS,
        help="must match the model input limit configured in the app",
    )
    parser.add_argument(
        "--chunk-tokens",
        type=int,
        default=DEFAULT_CHUNK_TOKENS,
        help="maximum passage body tokens before prompt/title overhead",
    )
    parser.add_argument(
        "--overlap-tokens",
        type=int,
        default=DEFAULT_OVERLAP_TOKENS,
        help="token overlap between consecutive passages",
    )
    parser.add_argument(
        "--limit",
        type=int,
        help="embed only the first N passages (use for a speed test, not a full index)",
    )
    parser.add_argument(
        "--cpu-threads",
        type=int,
        default=max(1, os.cpu_count() or 2),
        help="CPU worker thread count in hybrid mode",
    )
    parser.add_argument(
        "--tokenizer-workers",
        type=int,
        default=DEFAULT_TOKENIZER_WORKERS,
        help="parallel CPU workers for tokenizer-aware passage splitting",
    )
    parser.add_argument(
        "--backend",
        choices=("auto", "torch", "openvino", "hybrid"),
        default="auto",
        help="auto selects CPU + Intel XPU hybrid when XPU is available",
    )
    parser.add_argument(
        "--device",
        default="auto",
        help="auto, cpu, cuda, mps, or xpu for torch; auto, CPU, or GPU for OpenVINO",
    )
    args = parser.parse_args()
    if args.batch_size < 1:
        parser.error("--batch-size must be at least 1")
    if args.max_input_tokens < 64:
        parser.error("--max-input-tokens must be at least 64")
    if args.chunk_tokens < 1:
        parser.error("--chunk-tokens must be at least 1")
    if args.overlap_tokens < 0 or args.overlap_tokens >= args.chunk_tokens:
        parser.error("--overlap-tokens must be non-negative and smaller than --chunk-tokens")
    if args.limit is not None and args.limit < 1:
        parser.error("--limit must be at least 1")
    if args.cpu_threads < 1:
        parser.error("--cpu-threads must be at least 1")
    if args.tokenizer_workers < 1:
        parser.error("--tokenizer-workers must be at least 1")
    return args


def select_backend(requested_backend, device, xpu_available):
    if requested_backend != "auto":
        return requested_backend
    if device.lower() in ("auto", "xpu", "gpu") and xpu_available:
        return "hybrid"
    if device.lower() in ("xpu", "gpu") and not xpu_available:
        raise SystemExit(
            f"Intel XPU was requested with --device {device}, but torch.xpu "
            "is unavailable. Check the PyTorch XPU runtime and driver."
        )
    return "torch"


def make_model_inputs(documents):
    try:
        return [
            f"title: {document['title'] or 'none'} | text: {document['text']}"
            for document in documents
        ]
    except (KeyError, TypeError) as error:
        raise ValueError(f"Malformed document in export: {error}") from error


def create_passages(documents, tokenizer, args, on_progress=None):
    passages = []
    special_tokens = tokenizer.num_special_tokens_to_add(pair=False)

    for source_index, source in enumerate(documents, start=1):
        try:
            document_index = source["documentIndex"]
            language = source["language"]
            title = " ".join(source["title"].split())
            text = " ".join(source["text"].split())
        except (KeyError, AttributeError, TypeError) as error:
            raise ValueError(f"Malformed translation document: {error}") from error

        if not isinstance(document_index, int) or document_index < 0:
            raise ValueError("Translation document has an invalid documentIndex.")
        if not isinstance(language, str) or not language:
            raise ValueError("Translation document has no language.")
        if not text:
            raise ValueError(
                f"Translation document {document_index}/{language} has empty text."
            )

        prefix = f"title: {title or 'none'} | text: "
        prefix_tokens = tokenizer.encode(prefix, add_special_tokens=False)
        body_limit = min(
            args.chunk_tokens,
            args.max_input_tokens - len(prefix_tokens) - special_tokens,
        )
        if body_limit <= args.overlap_tokens:
            raise ValueError(
                f"Title for document {document_index}/{language} leaves no room "
                "for a passage. Shorten the title or increase --max-input-tokens."
            )

        encoded = tokenizer(
            text,
            add_special_tokens=False,
            return_offsets_mapping=True,
            truncation=False,
        )
        offsets = [
            (start, end)
            for start, end in encoded["offset_mapping"]
            if end > start
        ]
        if not offsets:
            raise ValueError(
                f"Tokenizer produced no tokens for document {document_index}/{language}."
            )

        windows = []
        token_start = 0
        while token_start < len(offsets):
            token_end = min(token_start + body_limit, len(offsets))
            char_start = 0 if token_start == 0 else offsets[token_start][0]
            char_end = len(text) if token_end == len(offsets) else offsets[token_end - 1][1]
            passage_text = text[char_start:char_end].strip()
            if not passage_text:
                raise ValueError(
                    f"Tokenizer produced an empty passage for {document_index}/{language}."
                )
            windows.append(passage_text)
            if token_end == len(offsets):
                break
            token_start = token_end - args.overlap_tokens

        chunk_count = len(windows)
        for chunk_index, passage_text in enumerate(windows):
            model_input = f"title: {title or 'none'} | text: {passage_text}"
            input_token_count = len(
                tokenizer.encode(model_input, add_special_tokens=True)
            )
            if input_token_count > args.max_input_tokens:
                raise ValueError(
                    f"Passage {document_index}/{language}/{chunk_index} has "
                    f"{input_token_count} tokens; limit is {args.max_input_tokens}."
                )
            passages.append(
                {
                    "documentIndex": document_index,
                    "language": language,
                    "chunkIndex": chunk_index,
                    "chunkCount": chunk_count,
                    "title": title,
                    "text": passage_text,
                }
            )
        if on_progress is not None:
            on_progress(source_index, len(passages))

    return passages


def initialize_tokenizer():
    global _TOKENIZER
    from transformers import AutoTokenizer

    _TOKENIZER = AutoTokenizer.from_pretrained(DEFAULT_MODEL)


def tokenize_batch(task):
    documents, args = task
    return create_passages(documents, _TOKENIZER, args), len(documents)


def get_tokenizer_worker_count(documents, requested_workers):
    return min(requested_workers, max(1, len(documents) // 128))


def create_passages_parallel(documents, args, on_progress=None):
    worker_count = get_tokenizer_worker_count(
        documents,
        args.tokenizer_workers,
    )
    if worker_count == 1:
        initialize_tokenizer()
        passages = create_passages(documents, _TOKENIZER, args)
        if on_progress is not None:
            on_progress(len(documents), len(passages))
        return passages

    task_size = max(128, (len(documents) + worker_count - 1) // worker_count)
    tasks = [
        (documents[start : start + task_size], args)
        for start in range(0, len(documents), task_size)
    ]
    context = multiprocessing.get_context("spawn")
    passages = []
    processed = 0
    with context.Pool(
        processes=worker_count,
        initializer=initialize_tokenizer,
    ) as pool:
        for batch, source_count in pool.imap(tokenize_batch, tasks):
            passages.extend(batch)
            processed += source_count
            if on_progress is not None:
                on_progress(processed, len(passages))

    return passages
def write_manifest(path, exported, passages, args):
    manifest = {
        "formatVersion": FORMAT_VERSION,
        "indexVersion": INDEX_VERSION,
        "documentCount": exported["documentCount"],
        "fingerprintHigh": exported["fingerprintHigh"],
        "fingerprintLow": exported["fingerprintLow"],
        "vectorCount": len(passages),
        "maxInputTokens": args.max_input_tokens,
        "chunkTokens": args.chunk_tokens,
        "overlapTokens": args.overlap_tokens,
    }
    temporary_path = path.with_name(path.name + ".tmp")
    progress = ProgressReporter("Writing passage manifest", len(passages), "passages")
    try:
        with temporary_path.open("w", encoding="utf-8") as output:
            output.write(json.dumps(manifest, separators=(",", ":"))[:-1])
            output.write(',"vectors":[')
            for index, passage in enumerate(passages):
                if index:
                    output.write(",")
                json.dump(
                    {
                        "documentIndex": passage["documentIndex"],
                        "language": passage["language"],
                        "chunkIndex": passage["chunkIndex"],
                        "chunkCount": passage["chunkCount"],
                    },
                    output,
                    separators=(",", ":"),
                )
                progress.update(index + 1)
            output.write("]}")
            output.flush()
            os.fsync(output.fileno())
        os.replace(temporary_path, path)
        progress.update(len(passages))
    except Exception:
        temporary_path.unlink(missing_ok=True)
        raise


def hybrid_worker(
    device,
    documents_path,
    vectors_path,
    document_count,
    batch_size,
    cpu_threads,
    max_input_tokens,
    work_queue,
    result_queue,
):
    try:
        import numpy as np
        import torch
        from sentence_transformers import SentenceTransformer

        if device == "xpu":
            if not hasattr(torch, "xpu") or not torch.xpu.is_available():
                raise RuntimeError(
                    "PyTorch cannot access an Intel GPU. Install the PyTorch XPU "
                    "wheel and Intel GPU runtime, then verify torch.xpu.is_available()."
                )
        else:
            torch.set_num_threads(cpu_threads)

        print(f"[{device}] Loading the embedding model...", flush=True)
        exported = json.loads(documents_path.read_text(encoding="utf-8"))
        documents = exported["passages"]
        model = SentenceTransformer(DEFAULT_MODEL, device=device)
        model.max_seq_length = min(model.max_seq_length, max_input_tokens)
        print(f"[{device}] Model ready; processing assigned batches.", flush=True)
        vectors_file = np.memmap(
            vectors_path,
            dtype="<f4",
            mode="r+",
            shape=(document_count, DIMENSION),
        )

        while True:
            task = work_queue.get()
            if task is None:
                break
            start, end = task
            inputs = make_model_inputs(documents[start:end])
            vectors = model.encode(
                inputs,
                prompt="",
                batch_size=batch_size,
                show_progress_bar=False,
                convert_to_numpy=True,
                normalize_embeddings=True,
                precision="float32",
                truncate_dim=DIMENSION,
            )
            vectors = np.asarray(vectors, dtype="<f4")
            if vectors.shape != (end - start, DIMENSION):
                raise ValueError(
                    f"{device} returned shape {vectors.shape}; "
                    f"expected ({end - start}, {DIMENSION})."
                )
            if not np.isfinite(vectors).all():
                raise ValueError(
                    f"{device} returned non-finite values at passage {start}."
                )
            vectors_file[start:end] = vectors
            result_queue.put(("progress", end - start, device))

        vectors_file.flush()
        del vectors_file
        result_queue.put(("done", 0, device))
    except Exception:
        result_queue.put(("error", traceback.format_exc(), device))


def generate_hybrid(
    passages,
    passages_path,
    output_path,
    batch_size,
    cpu_threads,
    max_input_tokens,
):
    import numpy as np
    import torch

    if not hasattr(torch, "xpu") or not torch.xpu.is_available():
        raise SystemExit(
            "Hybrid mode requires an available Intel GPU in PyTorch. "
            "Install the Intel XPU PyTorch wheel and GPU runtime, then verify "
            "with: python -c \"import torch; print(torch.xpu.is_available())\""
        )

    print("[hybrid] Allocating the temporary vector file...", flush=True)
    output_path.parent.mkdir(parents=True, exist_ok=True)
    temporary_path = output_path.with_name(output_path.name + ".tmp")
    temporary_path.unlink(missing_ok=True)
    with temporary_path.open("wb") as file:
        file.truncate(len(passages) * DIMENSION * np.dtype("<f4").itemsize)

    context = multiprocessing.get_context("spawn")
    work_queue = context.Queue()
    result_queue = context.Queue()
    for start in range(0, len(passages), batch_size):
        work_queue.put((start, min(start + batch_size, len(passages))))
    work_queue.put(None)
    work_queue.put(None)

    workers = [
        context.Process(
            target=hybrid_worker,
            args=(
                device,
                passages_path,
                temporary_path,
                len(passages),
                batch_size,
                cpu_threads,
                max_input_tokens,
                work_queue,
                result_queue,
            ),
            name=f"search-index-{device}",
        )
        for device in ("cpu", "xpu")
    ]
    started = time.perf_counter()
    progress = ProgressReporter(
        "Embedding passages (CPU + Intel XPU)",
        len(passages),
        "passages",
        terminal_update_every_call=True,
    )
    total_done = 0
    worker_done = set()
    try:
        for worker in workers:
            worker.start()

        while len(worker_done) < len(workers):
            try:
                status, value, device = result_queue.get(timeout=1)
            except queue.Empty:
                failed = [worker for worker in workers if worker.exitcode not in (None, 0)]
                if failed:
                    raise RuntimeError(
                        f"Hybrid worker exited unexpectedly: {failed[0].name} "
                        f"(exit code {failed[0].exitcode})"
                    )
                continue

            if status == "error":
                raise RuntimeError(f"{device} worker failed:\n{value}")
            if status == "done":
                worker_done.add(device)
                continue

            total_done += value
            progress.update(total_done)

        for worker in workers:
            worker.join()
            if worker.exitcode != 0:
                raise RuntimeError(
                    f"Hybrid worker {worker.name} failed with exit code {worker.exitcode}."
                )

        if total_done != len(passages):
            raise RuntimeError(
                f"Generated {total_done} vectors; expected {len(passages)}."
            )
        expected_bytes = len(passages) * DIMENSION * np.dtype("<f4").itemsize
        if temporary_path.stat().st_size != expected_bytes:
            raise ValueError("Hybrid output file has an unexpected size.")
        with temporary_path.open("rb") as generated_vectors:
            os.fsync(generated_vectors.fileno())
        os.replace(temporary_path, output_path)
    except Exception:
        for worker in workers:
            if worker.is_alive():
                worker.terminate()
                worker.join()
        temporary_path.unlink(missing_ok=True)
        raise
    finally:
        work_queue.close()
        result_queue.close()

    print(f"[hybrid] Saved vectors to {output_path}", flush=True)


def main():
    args = parse_args()
    documents_path = args.documents.resolve()
    output_path = args.output.resolve()
    manifest_path = output_path.with_name(output_path.name + ".manifest.json")

    print("[1/5] Validating the exported corpus...", flush=True)
    try:
        import numpy as np
        from sentence_transformers import SentenceTransformer
        import torch
    except ImportError as error:
        raise SystemExit(
            "Missing dependency. Install NumPy, PyTorch for your laptop, and "
            "sentence-transformers, then rerun this script."
        ) from error

    try:
        exported = json.loads(documents_path.read_text(encoding="utf-8"))
    except OSError as error:
        raise SystemExit(f"Cannot read document export {documents_path}: {error}") from error
    except json.JSONDecodeError as error:
        raise SystemExit(f"Invalid document export {documents_path}: {error}") from error

    documents = exported.get("documents")
    if (
        exported.get("formatVersion") != FORMAT_VERSION
        or exported.get("indexVersion") != INDEX_VERSION
        or not isinstance(exported.get("documentCount"), int)
        or exported["documentCount"] < 1
        or not isinstance(documents, list)
        or exported.get("translationCount") != len(documents)
        or exported.get("languages") != ["arabic", "english", "pashto", "dari"]
        or not documents
    ):
        raise SystemExit(
            "Translation export is missing, malformed, or has an unsupported format."
        )

    print(
        f"  {len(documents):,} translations across "
        f"{exported['documentCount']:,} logical documents",
        flush=True,
    )
    backend = select_backend(
        args.backend,
        args.device,
        hasattr(torch, "xpu") and torch.xpu.is_available(),
    )
    if backend == "hybrid":
        print(
            f"[auto] Intel XPU detected: {torch.xpu.get_device_name(0)}",
            flush=True,
        )
    elif args.backend == "auto":
        print(
            "[auto] Intel XPU unavailable; using the PyTorch automatic device.",
            flush=True,
        )

    tokenizer_workers = get_tokenizer_worker_count(
        documents,
        args.tokenizer_workers,
    )
    print(
        f"[2/5] Starting {tokenizer_workers} parallel tokenizer workers...",
        flush=True,
    )
    print("[3/5] Splitting complete translations into overlapping passages...", flush=True)
    passage_progress = ProgressReporter(
        "Tokenizing translations",
        len(documents),
        "translations",
    )
    try:
        passages = create_passages_parallel(
            documents,
            args,
            on_progress=lambda done, count: passage_progress.update(
                done,
                detail=f"{count:,} passages",
            ),
        )
    except (KeyError, TypeError, ValueError) as error:
        raise SystemExit(f"Could not split full translations into passages: {error}") from error
    if not passages:
        raise SystemExit("No non-empty translated text was found to embed.")
    print(
        f"  Prepared {len(passages):,} passages "
        f"({args.chunk_tokens} body-token target, {args.overlap_tokens} overlap)",
        flush=True,
    )

    if args.limit is not None:
        passages = passages[: args.limit]
        print(
            f"Speed-test mode: embedding only {len(passages):,} of "
            "the generated passages. Do not pack a limited run."
        )

    if backend == "hybrid":
        print(
            "[4/5] Loading CPU and Intel XPU embedding workers...",
            flush=True,
        )
        print(
            "Running concurrent CPU + Intel GPU workers. This loads two model "
            "copies; integrated graphics shares system memory, so monitor RAM."
        )
        with tempfile.TemporaryDirectory(prefix="search-passages-") as temp_dir:
            passages_path = Path(temp_dir) / "passages.json"
            passages_path.write_text(
                json.dumps({"passages": passages}, separators=(",", ":")),
                encoding="utf-8",
            )
            generate_hybrid(
                passages,
                passages_path,
                output_path,
                args.batch_size,
                args.cpu_threads,
                args.max_input_tokens,
            )
        print("[5/5] Validating vectors and writing the passage manifest...", flush=True)
        write_manifest(manifest_path, exported, passages, args)
        print(f"Manifest saved to {manifest_path}")
        return

    if backend == "openvino":
        try:
            import openvino as ov
        except ImportError as error:
            raise SystemExit(
                'OpenVINO is not installed. Run: pip install "sentence-transformers[openvino]"'
            ) from error

        available_devices = ov.Core().available_devices
        has_gpu = any(
            device == "GPU" or device.startswith("GPU.")
            for device in available_devices
        )
        if args.device.lower() == "auto":
            device = "GPU" if has_gpu else "CPU"
        else:
            device = args.device.upper()
        if device.startswith("GPU") and not has_gpu:
            raise SystemExit(
                "OpenVINO did not find an Intel GPU. Check the GPU driver, "
                "or pass --device CPU."
            )
        print(
            f"[4/5] Loading {DEFAULT_MODEL} with OpenVINO on {device}...",
            flush=True,
        )
        model = SentenceTransformer(
            DEFAULT_MODEL,
            backend="openvino",
            model_kwargs={"device": device},
        )
    else:
        device = None if args.device.lower() == "auto" else args.device
        print(
            f"[4/5] Loading {DEFAULT_MODEL} with PyTorch on "
            f"{'automatic device selection' if device is None else device}...",
            flush=True,
        )
        model = SentenceTransformer(DEFAULT_MODEL, device=device)

    model.max_seq_length = min(model.max_seq_length, args.max_input_tokens)
    print(
        f"  Model ready on {device or 'the automatic device'}; "
        f"input limit {model.max_seq_length} tokens",
        flush=True,
    )
    print(f"[5/5] Embedding {len(passages):,} passages...", flush=True)
    output_path.parent.mkdir(parents=True, exist_ok=True)
    temporary_path = output_path.with_name(output_path.name + ".tmp")
    started = time.perf_counter()
    embedding_progress = ProgressReporter(
        "Embedding passages",
        len(passages),
        "passages",
        terminal_update_every_call=True,
    )
    try:
        with temporary_path.open("wb") as output:
            for start in range(0, len(passages), args.batch_size):
                batch = passages[start : start + args.batch_size]
                inputs = make_model_inputs(batch)
                vectors = model.encode(
                    inputs,
                    prompt="",
                    batch_size=args.batch_size,
                    show_progress_bar=False,
                    convert_to_numpy=True,
                    normalize_embeddings=True,
                    precision="float32",
                    truncate_dim=DIMENSION,
                )
                vectors = np.asarray(vectors, dtype="<f4")
                if vectors.shape != (len(batch), DIMENSION):
                    raise ValueError(
                        f"Model returned shape {vectors.shape}; "
                        f"expected ({len(batch)}, {DIMENSION})."
                    )
                if not np.isfinite(vectors).all():
                    raise ValueError(
                        f"Embedding batch at passage {start} has non-finite values."
                    )
                vectors.tofile(output)

                done = start + len(batch)
                embedding_progress.update(done)

        expected_bytes = len(passages) * DIMENSION * np.dtype("<f4").itemsize
        actual_bytes = temporary_path.stat().st_size
        if actual_bytes != expected_bytes:
            raise ValueError(
                f"Generated file has {actual_bytes} bytes; expected {expected_bytes}."
            )
        with temporary_path.open("rb") as generated_vectors:
            os.fsync(generated_vectors.fileno())
        os.replace(temporary_path, output_path)
        print("[manifest] Validating and recording passage references...", flush=True)
        write_manifest(manifest_path, exported, passages, args)
    except Exception:
        temporary_path.unlink(missing_ok=True)
        raise

    print(f"Saved {len(passages):,} passage vectors to {output_path}")
    print(f"Manifest saved to {manifest_path}")
    print(f"Embedding stage finished in {format_duration(time.perf_counter() - started)}.")


if __name__ == "__main__":
    try:
        main()
    except Exception as error:
        print(f"Vector generation failed: {error}", file=sys.stderr)
        raise

# Welcome to Zād al-Hudā App

## Prebuilt semantic search index

The app loads the index from `assets/search-index.bin` and
`assets/search-index.json`, then saves it locally for subsequent launches. It
does not embed the corpus during normal search. Generate index vectors on a
computer rather than on a phone. The laptop script uses the Hugging Face
`google/embeddinggemma-2` Sentence Transformers model and the same document
text format and 256-dimensional normalized vectors as the app.

Create a Python environment and install Sentence Transformers:

```sh
python3 -m venv .venv-index
source .venv-index/bin/activate
python -m pip install sentence-transformers
python -m pip install --upgrade "git+https://github.com/huggingface/transformers.git"
```

The latest Transformers development version may be required for
`google/embeddinggemma-2`; the stable version installed by Sentence
Transformers may not recognize its model architecture.

For concurrent CPU + Intel GPU generation, install PyTorch's XPU wheels and
the Intel GPU runtime/driver required by your Linux distribution:

```sh
python -m pip uninstall -y torch torchvision
python -m pip install torch torchvision --index-url https://download.pytorch.org/whl/xpu
python -c "import torch; print(torch.xpu.is_available()); print(torch.xpu.get_device_name(0) if torch.xpu.is_available() else 'No Intel GPU')"
```

The check must print `True` and the Intel GPU name before using hybrid mode.
Intel's [PyTorch GPU prerequisites](https://www.intel.com/content/www/us/en/developer/articles/tool/pytorch-prerequisites-for-intel-gpu.html)
cover supported GPUs and Linux driver installation. If you previously
installed a different PyTorch build, pip replaces it with the XPU build.

Run this from the repository root to export the corpus, create separate
passage embeddings for every available Arabic, English, Pashto, and Dari
translation, split long text into overlapping tokenizer-based passages, and
package the new index:

```sh
bash scripts/rebuild-search-index.sh
```

The first run downloads the model to the local Hugging Face cache. Full text is
preserved: passages use up to 192 body tokens with a 24-token overlap, within
the app's 256-token model input. The packer verifies that every non-empty
translation has all of its passages before replacing the bundled assets.
Temporary export/vector files are kept outside the repository and cleaned up
when the command finishes.

The script uses the repository's `.venv-index` when present; otherwise it uses
`python3` (or the executable in `PYTHON`). To choose a device or adjust memory
use, pass the vector-generator options through the wrapper:

```sh
bash scripts/rebuild-search-index.sh --backend torch --device cpu --batch-size 32
```

The default `--backend auto` detects Intel XPU. When available, it runs the
CPU and Intel GPU embedding workers concurrently. The CPU worker uses all
logical CPU threads by default, while tokenizer-aware passage splitting uses
up to 4 parallel CPU workers. Use `--cpu-threads`, `--tokenizer-workers`, or
`--batch-size` to tune resource use for your machine.

The wrapper prints named progress for dependency checks, corpus export,
tokenization, model loading, embedding batches, manifest writing, validation,
and asset publishing. It reports the failing stage and exit status on errors.
The packer fsyncs temporary files and rolls back to the previous bundled
assets if publishing fails.

PyTorch also supports `cuda` and `mps` where installed. On a supported Intel
GPU, `--backend hybrid --cpu-threads 4` runs CPU and XPU workers concurrently;
it loads two model copies and may need substantially more RAM. Reduce
`--batch-size` if memory is tight.

The app searches all translation vectors and merges passage hits back into
whole-verse/hadith results. Include the generated
`assets/search-index.bin` and `assets/search-index.json` in the app build. The
app validates the corpus fingerprint and index format; old persisted indexes
are rebuilt automatically, while missing or stale bundled assets produce an
explicit search-index error.

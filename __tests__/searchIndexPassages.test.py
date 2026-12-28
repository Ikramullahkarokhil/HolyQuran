import importlib.util
import re
from io import StringIO
import unittest
from unittest import mock
from pathlib import Path
from types import SimpleNamespace


SCRIPT_PATH = Path(__file__).parents[1] / "scripts" / "generate-search-vectors.py"
SPEC = importlib.util.spec_from_file_location("search_vectors", SCRIPT_PATH)
SEARCH_VECTORS = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(SEARCH_VECTORS)


class WordTokenizer:
    def _offsets(self, text):
        return [(match.start(), match.end()) for match in re.finditer(r"\S+", text)]

    def encode(self, text, add_special_tokens=False):
        tokens = list(range(len(self._offsets(text))))
        return tokens + ([0, 0] if add_special_tokens else [])

    def num_special_tokens_to_add(self, pair=False):
        return 2

    def __call__(
        self,
        text,
        add_special_tokens=False,
        return_offsets_mapping=False,
        truncation=False,
    ):
        return {"offset_mapping": self._offsets(text)}


class TerminalOutput(StringIO):
    def isatty(self):
        return True


class SearchIndexPassageTests(unittest.TestCase):
    def test_auto_backend_selects_hybrid_only_for_available_xpu(self):
        self.assertEqual(
            SEARCH_VECTORS.select_backend("auto", "auto", True),
            "hybrid",
        )
        self.assertEqual(
            SEARCH_VECTORS.select_backend("auto", "auto", False),
            "torch",
        )
        self.assertEqual(
            SEARCH_VECTORS.select_backend("auto", "cpu", True),
            "torch",
        )
        self.assertEqual(
            SEARCH_VECTORS.select_backend("torch", "auto", True),
            "torch",
        )
        with self.assertRaises(SystemExit):
            SEARCH_VECTORS.select_backend("auto", "xpu", False)

    def test_long_translation_is_fully_covered_with_overlap(self):
        text = " ".join(
            f"word{index:03d}" for index in range(120)
        )
        args = SimpleNamespace(
            chunk_tokens=18,
            overlap_tokens=4,
            max_input_tokens=32,
        )
        passages = SEARCH_VECTORS.create_passages(
            [
                {
                    "documentIndex": 7,
                    "language": "english",
                    "title": "Long source",
                    "text": text,
                }
            ],
            WordTokenizer(),
            args,
        )

        self.assertGreater(len(passages), 1)
        self.assertEqual(passages[0]["text"].split()[0], "word000")
        self.assertEqual(passages[-1]["text"].split()[-1], "word119")
        self.assertTrue(
            all(len(passage["text"].split()) <= args.chunk_tokens for passage in passages)
        )
        for index, passage in enumerate(passages):
            self.assertEqual(passage["chunkIndex"], index)
            self.assertEqual(passage["chunkCount"], len(passages))

        reconstructed = passages[0]["text"].split()
        for passage in passages[1:]:
            words = passage["text"].split()
            overlap = 0
            for candidate in range(1, min(len(reconstructed), len(words)) + 1):
                if reconstructed[-candidate:] == words[:candidate]:
                    overlap = candidate
            self.assertGreater(overlap, 0)
            reconstructed.extend(words[overlap:])
        self.assertEqual(reconstructed, text.split())

    def test_terminal_embedding_progress_updates_for_each_call(self):
        output = TerminalOutput()
        reporter = SEARCH_VECTORS.ProgressReporter(
            "Embedding passages",
            1000,
            "passages",
            terminal_update_every_call=True,
        )

        with mock.patch.object(SEARCH_VECTORS.sys, "stdout", output):
            reporter.update(1)
            reporter.update(2)

        self.assertEqual(output.getvalue().count("\r"), 2)


if __name__ == "__main__":
    unittest.main()

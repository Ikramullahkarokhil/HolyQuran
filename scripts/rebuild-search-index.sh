#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"
CURRENT_STAGE="initialization"

on_error() {
  local status=$?
  printf '\n[failed] %s (exit %s)\n' "$CURRENT_STAGE" "$status" >&2
  exit "$status"
}
trap on_error ERR

fail() {
  local message=$1
  printf '\n[failed] %s: %s\n' "$CURRENT_STAGE" "$message" >&2
  exit 1
}

if [[ "${1:-}" == "--help" || "${1:-}" == "-h" ]]; then
  cat <<'HELP'
Rebuild the bundled multilingual, full-text semantic-search index.

Usage:
  bash scripts/rebuild-search-index.sh [vector-generator options]

Options are passed to scripts/generate-search-vectors.py, for example:
  (default) auto: use Intel XPU + CPU hybrid when available
  --backend torch --device cpu --batch-size 32
  --backend hybrid --cpu-threads 4
HELP
  exit 0
fi

PYTHON_BIN="${PYTHON:-python3}"
if [[ -z "${PYTHON:-}" && -x "$ROOT/.venv-index/bin/python" ]]; then
  PYTHON_BIN="$ROOT/.venv-index/bin/python"
fi

CURRENT_STAGE="checking Python dependencies"
printf '[1/4] Checking local Python dependencies with %s...\n' "$PYTHON_BIN"
if ! "$PYTHON_BIN" -c \
  'import numpy, sentence_transformers, transformers' >/dev/null 2>&1; then
  fail "Missing Python index dependencies. See the search-index setup in README.md."
fi
echo "[1/4] Dependencies are ready."

TEMP_DIR="$(mktemp -d "${TMPDIR:-/tmp}/holyquran-search-index.XXXXXX")"
cleanup() {
  rm -f \
    "$TEMP_DIR/search-documents.json" \
    "$TEMP_DIR/search-vectors.bin" \
    "$TEMP_DIR/search-vectors.bin.manifest.json" \
    "$TEMP_DIR/search-vectors.bin.tmp" \
    "$TEMP_DIR/search-vectors.bin.manifest.json.tmp"
  rmdir "$TEMP_DIR" 2>/dev/null || true
}
trap cleanup EXIT

CURRENT_STAGE="exporting the complete multilingual corpus"
echo "[2/4] Exporting complete Quran and hadith translations..."
node scripts/build-search-index.js \
  --export-documents "$TEMP_DIR/search-documents.json"

CURRENT_STAGE="creating passage embeddings"
echo "[3/4] Tokenizing full text and generating multilingual passage embeddings..."
"$PYTHON_BIN" scripts/generate-search-vectors.py \
  --documents "$TEMP_DIR/search-documents.json" \
  --output "$TEMP_DIR/search-vectors.bin" \
  "$@"

CURRENT_STAGE="validating and packing the index"
echo "[4/4] Validating passage coverage and packing the app index..."
node scripts/build-search-index.js \
  --vectors "$TEMP_DIR/search-vectors.bin" \
  --manifest "$TEMP_DIR/search-vectors.bin.manifest.json"

CURRENT_STAGE="completed"
echo "[done] Search index rebuilt successfully."

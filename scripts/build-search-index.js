#!/usr/bin/env node
/**
 * build-search-index.js
 *
 * Pure Node.js (zero dependencies) packer for the app's precomputed vectors.
 * Builds the corpus fingerprint and quantized format that searchEngine.js
 * expects. Embedding vectors are supplied separately with --vectors.
 *
 * Usage:
 *   npm run index:search -- --dry-run
 *   npm run index:search -- --export-documents path/to/search-documents.json
 *   npm run index:search -- --vectors path/to/vectors.bin --manifest path/to/vectors.manifest.json
 *
 * The script itself never loads a neural-network library.
 * The vector generator supplies one 256-dim float32 vector per text passage.
 */

import fs from "node:fs";
import { Buffer } from "node:buffer";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ROOT = path.resolve(__dirname, "..");
const DIMENSION = 256;
const MODEL_INPUT_TOKEN_LIMIT = 256;
const INDEX_VERSION = 5;
const FORMAT_VERSION = 2;
const LANGUAGES = ["arabic", "english", "pashto", "dari"];
const LANGUAGE_IDS = Object.fromEntries(
  LANGUAGES.map((language, index) => [language, index]),
);
const RECORD_BYTES = 4 + 1 + 4 + DIMENSION; // document index, language, scale, int8[256]
const PROGRESS_INTERVAL_PERCENT = 5;

function formatDuration(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return "--";
  const rounded = Math.ceil(seconds);
  const hours = Math.floor(rounded / 3600);
  const minutes = Math.floor((rounded % 3600) / 60);
  const remainingSeconds = rounded % 60;
  if (hours > 0) return `${hours}h ${minutes}m`;
  if (minutes > 0) return `${minutes}m ${remainingSeconds}s`;
  return `${remainingSeconds}s`;
}

function createProgressReporter(label, total, unit) {
  const startedAt = Date.now();
  let lastPercent = -PROGRESS_INTERVAL_PERCENT;
  return (done) => {
    const percent = total > 0 ? Math.min(100, Math.floor((done / total) * 100)) : 100;
    if (
      done < total &&
      percent < lastPercent + PROGRESS_INTERVAL_PERCENT &&
      process.stdout.isTTY !== true
    ) {
      return;
    }
    if (percent === lastPercent && done < total) return;
    lastPercent = percent;
    const elapsedSeconds = (Date.now() - startedAt) / 1000;
    const rate = elapsedSeconds > 0 ? done / elapsedSeconds : 0;
    const eta =
      rate > 0 && total > done ? formatDuration((total - done) / rate) : "0s";
    const line =
      `${label}: ${percent}% (${done.toLocaleString()}/${total.toLocaleString()} ${unit}; ` +
      `${rate.toFixed(1)} ${unit}/s; ETA ${eta})`;
    if (process.stdout.isTTY) {
      process.stdout.write(`\r${line.padEnd(110)}`);
      if (done >= total) process.stdout.write("\n");
    } else {
      console.log(`[progress] ${line}`);
    }
  };
}

const COLLECTIONS = [
  [
    "bukhari",
    "Sahih Bukhari",
    "sahih_bukhari",
    "sahih_bukhari_arabic.json",
    "sahih_bukhari_english.json",
  ],
  [
    "muslim",
    "Sahih Muslim",
    "sahih_muslim",
    "sahih_muslim_arabic.json",
    "sahih_muslim_english.json",
  ],
  [
    "tirmidhi",
    "Jami at-Tirmidhi",
    "Jami_at-Tirmidhi",
    "tirmidhi_arabic.json",
    "tirmidhi_english.json",
  ],
  [
    "abi-dawud",
    "Sunan Abi Dawud",
    "Sunan_Abi_Dawud",
    "abi_dawud_arabic.json",
    "abi_dawud_english.json",
  ],
  [
    "an-nasai",
    "Sunan an-Nasai",
    "Sunan_an-Nasai",
    "an_nasai_arabic.json",
    "an_nasai_english.json",
  ],
  [
    "ibn-majah",
    "Sunan Ibn Majah",
    "Sunan_Ibn_Majah",
    "ibn_majah_arabic.json",
    "ibn_majah_english.json",
  ],
];

// ─── Helpers ────────────────────────────────────────────────────────────────

function readJson(filePath) {
  return JSON.parse(fs.readFileSync(filePath, "utf8"));
}

function normalizeText(value) {
  if (typeof value !== "string") return "";
  return value.replace(/\s+/g, " ").trim();
}

function hadithId(item) {
  const reference = item?.reference || {};
  const value = reference.hadith || item?.hadithnumber || "";
  return String(value);
}

function hadithKey(item) {
  const reference = item?.reference || {};
  const bookNumber =
    reference.book !== undefined && reference.book !== null
      ? String(reference.book)
      : "";
  return `${bookNumber}-${hadithId(item)}`;
}

function addDocument(documents, docId, docType, title, translations) {
  documents.push({
    id: docId,
    type: docType,
    title: title || "",
    translations: Object.fromEntries(
      LANGUAGES.map((language) => [
        language,
        normalizeText(translations[language]),
      ]),
    ),
  });
}

// ─── Corpus (identical order & IDs to searchEngine.js) ──────────────────────

function buildCorpus() {
  const quranRoot = path.join(ROOT, "assets", "QuranData");
  console.log("[corpus 1/3] Loading Quran translations...");
  const quranLanguages = {
    arabic: "ArabicQuran.json",
    english: "EnglishQuran.json",
    pashto: "PashtoQuran.json",
    dari: "PersianQuran.json",
  };

  const versesByLanguage = {};
  for (const [language, filename] of Object.entries(quranLanguages)) {
    const data = readJson(path.join(quranRoot, filename));
    versesByLanguage[language] = Object.fromEntries(
      Object.values(data.quran["quran-uthmani-hafs"]).map((v) => [v.id, v]),
    );
    console.log(
      `  Loaded ${language}: ${Object.keys(versesByLanguage[language]).length.toLocaleString()} verses`,
    );
  }

  const surahNames = Object.fromEntries(
    readJson(path.join(quranRoot, "QuranMetaData", "surahs.json")).map((s) => [
      s.index,
      s.name,
    ]),
  );

  const documents = [];

  // Quran
  for (const verse of Object.values(versesByLanguage.arabic)) {
    const verseId = verse.id;
    const title = surahNames[verse.surah] ?? `Surah ${verse.surah}`;
    const translations = Object.fromEntries(
      Object.keys(quranLanguages).map((language) => [
        language,
        versesByLanguage[language][verseId]?.verse ?? "",
      ]),
    );
    addDocument(
      documents,
      `quran-${verseId}`,
      "quran",
      title,
      translations,
    );
  }

  // Six major collections
  const hadithRoot = path.join(ROOT, "assets", "Hadiths");
  console.log("[corpus 2/3] Merging Arabic and English hadith collections...");
  let collectionProgress = 0;
  for (const [
    collection,
    collectionName,
    directory,
    arabicFile,
    englishFile,
  ] of COLLECTIONS) {
    const collectionDir = path.join(hadithRoot, directory);
    const arabicHadiths = readJson(path.join(collectionDir, arabicFile));
    const englishHadiths = readJson(path.join(collectionDir, englishFile));
    const englishByKey = Object.fromEntries(
      englishHadiths.map((item) => [hadithKey(item), item]),
    );

    arabicHadiths.forEach((hadith, index) => {
      const identifier = hadithId(hadith);
      const reference = hadith.reference || {};
      const bookNumber =
        reference.book !== undefined && reference.book !== null
          ? String(reference.book)
          : "";
      const english = englishByKey[`${bookNumber}-${identifier}`];
      addDocument(
        documents,
        `hadith-${collection}-${bookNumber}-${identifier || index}`,
        "hadith",
        collectionName,
        {
          arabic: hadith.text || "",
          english: english?.text || "",
          pashto: "",
          dari: "",
        },
      );
    });
    collectionProgress += 1;
    console.log(
      `  Collection ${collectionProgress}/6: ${collectionName} ` +
        `(${arabicHadiths.length.toLocaleString()} hadiths)`,
    );
  }

  // Jawami' al-Kalim
  console.log("[corpus 3/3] Loading Jawami al-Kalim...");
  const jawamiItems = readJson(path.join(hadithRoot, "jawami_al_kalim.json"));
  for (const item of jawamiItems) {
    const identifier = item.id;
    addDocument(
      documents,
      `jawami-${identifier !== undefined && identifier !== null ? identifier : ""}`,
      "hadith",
      "Jawami al-Kalim",
      {
        english: item.english || "",
        arabic: item.arabic || "",
        pashto: item.pashto || "",
        dari: item.dari || "",
      },
    );
  }
  console.log(
    `  Loaded ${jawamiItems.length.toLocaleString()} Jawami al-Kalim entries`,
  );

  return documents;
}

// ─── Fingerprint (bit-identical to searchEngine.js) ─────────────────────────

function fingerprint(documents) {
  let first = 0x811c9dc5;
  let second = 0x9e3779b9;

  function update(value) {
    for (let i = 0; i < value.length; i++) {
      const codeUnit = value.charCodeAt(i);
      first = Math.imul(first ^ codeUnit, 0x01000193) >>> 0;
      second = Math.imul(second ^ codeUnit, 0x85ebca6b) >>> 0;
    }
    first = Math.imul(first ^ 0xff, 0x01000193) >>> 0;
    second = Math.imul(second ^ 0xff, 0x85ebca6b) >>> 0;
  }

  const report = createProgressReporter("Fingerprinting", documents.length, "docs");
  let processed = 0;
  for (const document of documents) {
    update(document.id);
    update(document.type);
    update(normalizeText(document.title));
    for (const language of LANGUAGES) {
      update(language);
      update(normalizeText(document.translations[language]));
    }
    processed += 1;
    report(processed);
  }

  return [first, second];
}

function getMetadata(documents, vectorCount) {
  const [high, low] = fingerprint(documents);
  const translationCount = documents.reduce(
    (count, document) =>
      count +
      LANGUAGES.filter((language) => document.translations[language]).length,
    0,
  );
  return {
    formatVersion: FORMAT_VERSION,
    indexVersion: INDEX_VERSION,
    count: vectorCount,
    documentCount: documents.length,
    translationCount,
    maxInputTokens: MODEL_INPUT_TOKEN_LIMIT,
    dimension: DIMENSION,
    recordBytes: RECORD_BYTES,
    languages: LANGUAGES,
    fingerprintHigh: high,
    fingerprintLow: low,
  };
}

// ─── Vector quantization ────────────────────────────────────────────────────

function quantizeVector(buffer, byteOffset) {
  let maxAbs = 0;
  for (let i = 0; i < DIMENSION; i++) {
    const value = buffer.readFloatLE(byteOffset + i * 4);
    if (!Number.isFinite(value)) {
      throw new Error(`Vector contains a non-finite value at dimension ${i}`);
    }
    const a = Math.abs(value);
    if (a > maxAbs) maxAbs = a;
  }
  if (maxAbs === 0) {
    throw new Error("Embedding model generated a zero vector.");
  }
  const scale = maxAbs / 127.0;

  const quantized = Buffer.alloc(DIMENSION);
  for (let i = 0; i < DIMENSION; i++) {
    let q = Math.round(buffer.readFloatLE(byteOffset + i * 4) / scale);
    if (q > 127) q = 127;
    if (q < -127) q = -127;
    quantized.writeInt8(q, i);
  }
  return { scale, quantized };
}

function fsyncFile(filePath) {
  const descriptor = fs.openSync(filePath, "r");
  try {
    fs.fsyncSync(descriptor);
  } finally {
    fs.closeSync(descriptor);
  }
}

function publishIndexAssets(binaryTmp, metadataTmp, binaryPath, metadataPath) {
  const binaryBackup = `${binaryPath}.previous`;
  const metadataBackup = `${metadataPath}.previous`;
  const backups = [];
  const movedNewAssets = [];

  try {
    fsyncFile(binaryTmp);
    fsyncFile(metadataTmp);

    for (const [destination, backup] of [
      [binaryPath, binaryBackup],
      [metadataPath, metadataBackup],
    ]) {
      if (fs.existsSync(backup)) fs.unlinkSync(backup);
      if (fs.existsSync(destination)) {
        fs.renameSync(destination, backup);
        backups.push({ destination, backup });
      }
    }

    for (const [temporary, destination] of [
      [binaryTmp, binaryPath],
      [metadataTmp, metadataPath],
    ]) {
      fs.renameSync(temporary, destination);
      movedNewAssets.push(destination);
    }

    fsyncFile(binaryPath);
    fsyncFile(metadataPath);
    for (const { backup } of backups) {
      try {
        fs.unlinkSync(backup);
      } catch (cleanupError) {
        console.warn(
          `[publish] Could not remove backup ${path.basename(backup)}:`,
          cleanupError.message,
        );
      }
    }
  } catch (error) {
    for (const destination of movedNewAssets) {
      if (fs.existsSync(destination)) fs.unlinkSync(destination);
    }
    for (const { destination, backup } of backups.reverse()) {
      if (fs.existsSync(backup)) fs.renameSync(backup, destination);
    }
    throw error;
  }
}

// ─── Write final artefacts ──────────────────────────────────────────────────

function writeIndex(documents, vectorsPath, manifestPath) {
  console.log("[pack 1/4] Loading and validating the vector manifest...");
  const manifest = readJson(manifestPath);
  const [fingerprintHigh, fingerprintLow] = fingerprint(documents);
  if (
    manifest?.formatVersion !== FORMAT_VERSION ||
    manifest?.indexVersion !== INDEX_VERSION ||
    manifest?.maxInputTokens !== MODEL_INPUT_TOKEN_LIMIT ||
    manifest?.documentCount !== documents.length ||
    manifest?.fingerprintHigh !== fingerprintHigh ||
    manifest?.fingerprintLow !== fingerprintLow ||
    !Array.isArray(manifest?.vectors) ||
    manifest.vectors.length !== manifest.vectorCount ||
    manifest.vectorCount < 1
  ) {
    throw new Error("Vector manifest is missing, malformed, or out of date.");
  }

  console.log(
    `[pack 2/4] Checking coverage for ${manifest.vectorCount.toLocaleString()} passage vectors...`,
  );
  const expectedPairs = new Set();
  const documentProgress = createProgressReporter(
    "Checking source translations",
    documents.length,
    "docs",
  );
  for (let documentIndex = 0; documentIndex < documents.length; documentIndex += 1) {
    const document = documents[documentIndex];
    for (const language of LANGUAGES) {
      if (document.translations[language]) {
        expectedPairs.add(`${documentIndex}:${language}`);
      }
    }
    documentProgress(documentIndex + 1);
  }
  const chunksByPair = new Map();
  const manifestProgress = createProgressReporter(
    "Checking passage manifest",
    manifest.vectors.length,
    "passages",
  );
  let processedVectors = 0;
  for (const vector of manifest.vectors) {
    const { documentIndex, language, chunkIndex, chunkCount } = vector;
    if (
      !Number.isSafeInteger(documentIndex) ||
      documentIndex < 0 ||
      documentIndex >= documents.length ||
      !LANGUAGES.includes(language) ||
      !documents[documentIndex].translations[language] ||
      !Number.isSafeInteger(chunkIndex) ||
      !Number.isSafeInteger(chunkCount) ||
      chunkCount < 1 ||
      chunkIndex < 0 ||
      chunkIndex >= chunkCount
    ) {
      throw new Error("Vector manifest contains an invalid passage reference.");
    }
    const key = `${documentIndex}:${language}`;
    const entry = chunksByPair.get(key) || { chunkCount, chunkIndexes: new Set() };
    if (
      entry.chunkCount !== chunkCount ||
      entry.chunkIndexes.has(chunkIndex)
    ) {
      throw new Error(`Vector manifest has duplicate or inconsistent chunks for ${key}.`);
    }
    entry.chunkIndexes.add(chunkIndex);
    chunksByPair.set(key, entry);
    processedVectors += 1;
    manifestProgress(processedVectors);
  }
  for (const pair of expectedPairs) {
    const chunks = chunksByPair.get(pair);
    if (
      !chunks ||
      chunks.chunkIndexes.size !== chunks.chunkCount ||
      [...chunks.chunkIndexes].some((index) => index >= chunks.chunkCount)
    ) {
      throw new Error(`Vector manifest is missing one or more passages for ${pair}.`);
    }
  }
  if (chunksByPair.size !== expectedPairs.size) {
    throw new Error("Vector manifest contains unexpected document translations.");
  }

  const vectorBytes = DIMENSION * Float32Array.BYTES_PER_ELEMENT;
  const expectedVectorBytes = manifest.vectorCount * vectorBytes;
  const actualVectorBytes = fs.statSync(vectorsPath).size;
  if (actualVectorBytes !== expectedVectorBytes) {
    throw new Error(
      `Vector file has ${actualVectorBytes} bytes; expected ${expectedVectorBytes}.`,
    );
  }
  const binaryPath = path.join(ROOT, "assets", "search-index.bin");
  const metadataPath = path.join(ROOT, "assets", "search-index.json");
  const binaryTmp = binaryPath + ".tmp";
  const metadataTmp = metadataPath + ".tmp";

  const vectorsFd = fs.openSync(vectorsPath, "r");
  const outputFd = fs.openSync(binaryTmp, "w");
  const recordsPerBatch = 512;
  const rawBatch = Buffer.alloc(recordsPerBatch * vectorBytes);
  const packedBatch = Buffer.alloc(recordsPerBatch * RECORD_BYTES);
  const packingProgress = createProgressReporter(
    "Packing vectors",
    manifest.vectorCount,
    "vectors",
  );

  try {
    console.log(
      `[pack 3/4] Quantizing and writing ${manifest.vectorCount.toLocaleString()} vectors...`,
    );
    for (let start = 0; start < manifest.vectorCount; start += recordsPerBatch) {
      const count = Math.min(recordsPerBatch, manifest.vectorCount - start);
      const rawBytes = count * vectorBytes;
      const bytesRead = fs.readSync(vectorsFd, rawBatch, 0, rawBytes, start * vectorBytes);
      if (bytesRead !== rawBytes) {
        throw new Error(`Could not read all vector data for batch starting at ${start}.`);
      }

      for (let offset = 0; offset < count; offset += 1) {
        const vectorIndex = start + offset;
        const reference = manifest.vectors[vectorIndex];
        const recordOffset = offset * RECORD_BYTES;
        const { scale, quantized } = quantizeVector(
          rawBatch,
          offset * vectorBytes,
        );
        packedBatch.writeUInt32LE(reference.documentIndex, recordOffset);
        packedBatch.writeUInt8(
          LANGUAGE_IDS[reference.language],
          recordOffset + 4,
        );
        packedBatch.writeFloatLE(scale, recordOffset + 5);
        quantized.copy(packedBatch, recordOffset + 9);
      }
      fs.writeSync(outputFd, packedBatch, 0, count * RECORD_BYTES);
      packingProgress(start + count);
    }
    fs.closeSync(outputFd);
    fs.closeSync(vectorsFd);

    console.log("[pack 4/4] Writing metadata and publishing the index assets...");
    const metadata = getMetadata(documents, manifest.vectorCount);
    fs.writeFileSync(
      metadataTmp,
      JSON.stringify(metadata, null, 2) + "\n",
      "utf8",
    );

    publishIndexAssets(binaryTmp, metadataTmp, binaryPath, metadataPath);

    console.log(
      `Built ${metadata.count.toLocaleString()} passage vectors for ` +
        `${metadata.documentCount.toLocaleString()} documents (${DIMENSION} dimensions)`,
    );
    console.log(`Index data: ${path.relative(ROOT, binaryPath)}`);
    console.log(`Metadata:   ${path.relative(ROOT, metadataPath)}`);
    console.log(
      `Data size:  ${(fs.statSync(binaryPath).size / (1024 * 1024)).toFixed(1)} MiB`,
    );
  } catch (err) {
    try {
      fs.closeSync(outputFd);
    } catch {}
    try {
      fs.closeSync(vectorsFd);
    } catch {}
    try {
      fs.unlinkSync(binaryTmp);
    } catch {}
    try {
      fs.unlinkSync(metadataTmp);
    } catch {}
    throw err;
  }
}

// ─── CLI ────────────────────────────────────────────────────────────────────

function parseArgs(argv) {
  const args = {
    dryRun: false,
    vectors: null,
    manifest: null,
    exportDocuments: null,
  };
  for (let i = 2; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--dry-run") args.dryRun = true;
    else if (a === "--vectors" && argv[i + 1]) args.vectors = argv[++i];
    else if (a === "--manifest" && argv[i + 1])
      args.manifest = argv[++i];
    else if (a === "--export-documents" && argv[i + 1])
      args.exportDocuments = argv[++i];
    else if (a === "--help" || a === "-h") {
      console.log(`Usage: npm run index:search -- [options]

Options:
  --dry-run                      Only build corpus + fingerprint (no embedding)
  --export-documents <file>      Export full translations for local embedding
  --vectors <file>               Path to float32[passages×256] vectors
  --manifest <file>              Passage manifest generated alongside vectors
  -h, --help                     Show help
`);
      process.exit(0);
    } else {
      console.error(`Unknown argument: ${a}`);
      process.exit(1);
    }
  }
  if (
    (args.dryRun &&
      (args.exportDocuments || args.vectors || args.manifest)) ||
    (args.exportDocuments && (args.vectors || args.manifest)) ||
    Boolean(args.vectors) !== Boolean(args.manifest)
  ) {
    console.error(
      "Choose exactly one mode: --dry-run, --export-documents, or --vectors with --manifest.",
    );
    process.exit(1);
  }
  return args;
}

function main() {
  const args = parseArgs(process.argv);

  console.log("[build 1/3] Building the complete source corpus...");
  const documents = buildCorpus();
  console.log("[build 2/3] Fingerprinting all source translations...");
  const [fingerprintHigh, fingerprintLow] = fingerprint(documents);

  console.log(
    `Corpus: ${documents.length.toLocaleString()} logical documents; ` +
      `fingerprint ${fingerprintHigh.toString(16).padStart(8, "0")}` +
      `${fingerprintLow.toString(16).padStart(8, "0")}`,
  );

  if (args.dryRun) {
    console.log("[done] Dry run complete; no embeddings were generated.");
    return;
  }

  if (args.exportDocuments) {
    const outputPath = path.resolve(ROOT, args.exportDocuments);
    fs.mkdirSync(path.dirname(outputPath), { recursive: true });
    const translationDocuments = [];
    const exportProgress = createProgressReporter(
      "Exporting translations",
      documents.length,
      "docs",
    );
    for (let documentIndex = 0; documentIndex < documents.length; documentIndex += 1) {
      const document = documents[documentIndex];
      for (const language of LANGUAGES) {
        const text = document.translations[language];
        if (!text) continue;
        translationDocuments.push({
          documentIndex,
          id: document.id,
          type: document.type,
          language,
          title: document.title,
          text,
        });
      }
      exportProgress(documentIndex + 1);
    }
    const exported = {
      formatVersion: FORMAT_VERSION,
      indexVersion: INDEX_VERSION,
      documentCount: documents.length,
      translationCount: translationDocuments.length,
      languages: LANGUAGES,
      fingerprintHigh,
      fingerprintLow,
      documents: translationDocuments,
    };
    console.log(
      `[build 3/3] Writing ${translationDocuments.length.toLocaleString()} translations to ${outputPath}...`,
    );
    fs.writeFileSync(outputPath, JSON.stringify(exported), "utf8");
    console.log(
      `Exported ${documents.length.toLocaleString()} logical documents and ` +
        `${translationDocuments.length.toLocaleString()} complete translations to ${outputPath}`,
    );
    console.log("[done] Corpus export complete.");
    return;
  }

  if (!args.vectors || !args.manifest) {
    console.error(
      "\nThis script has zero dependencies and therefore cannot run EmbeddingGemma itself.\n" +
        "For a complete local rebuild, run: bash scripts/rebuild-search-index.sh\n\n" +
        "Or export the corpus with --export-documents and generate vectors with:\n" +
        "  python3 scripts/generate-search-vectors.py --documents <export.json> --output <vectors.bin>\n" +
        "Then supply both the vectors and generated manifest:\n" +
        "  npm run index:search -- --vectors <vectors.bin> --manifest <vectors.manifest.json>\n\n" +
        "Or use --dry-run to validate corpus + fingerprint only.",
    );
    process.exit(1);
  }

  console.log("[build 3/3] Validating and packing generated vectors...");
  writeIndex(
    documents,
    path.resolve(ROOT, args.vectors),
    path.resolve(ROOT, args.manifest),
  );
}

main();

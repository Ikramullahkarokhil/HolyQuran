// searchEngine.js
//
// Semantic (AI) search engine for the Zād al-Hudā search screen, backed by the
// on-device EmbeddingGemma model. Each available translation is embedded
// independently; long text is indexed as overlapping passages and collapsed
// back to its logical document.
//
// Search = embed the query + language-filtered HNSW searches.

import { EmbeddingTask } from "react-native-litert-lm";
import {
  createShard,
  loadShard,
  mobileWalDefaults,
} from "react-native-qdrant-edge";
import { Asset } from "expo-asset";
import { Directory, File, Paths } from "expo-file-system";

import { getQuranVerses, getSurahNames } from "./quranData";
import {
  getAllHadiths,
  getHadithBooks,
  getHadithCollectionIds,
  getHadithId,
} from "./hadithData";
import {
  normalizeSearchLanguage,
  normalizeSearchQuery,
  splitSearchQuery,
} from "./searchQueryLanguage";
import { averageSearchVectors, mergeSearchMatches } from "./searchRanking";

// ─── Tunables ───────────────────────────────────────────────────────────────

export const MIN_QUERY_LENGTH = 2;
export const MAX_RESULTS = 60;

const EMBED_OPTIONS = { normalize: true, outputSize: 256 };
const EMBED_DIM = 256;
const MODEL_INPUT_TOKEN_LIMIT = 256;
const SEMANTIC_MIN_SCORE = 0.12;
const SEARCH_HNSW_EF = 256;
const SEARCH_CANDIDATES_PER_LANGUAGE = MAX_RESULTS * 4;
const SEARCH_INDEX_DIRECTORY = "zad-semantic-qdrant";
const SEARCH_INDEX_METADATA_FILE = "zad-semantic-qdrant.json";
const PREBUILT_INDEX_FORMAT_VERSION = 2;
const DOCUMENT_INDEX_BYTES = Uint32Array.BYTES_PER_ELEMENT;
const LANGUAGE_INDEX_BYTES = Uint8Array.BYTES_PER_ELEMENT;
const SCALE_BYTES = Float32Array.BYTES_PER_ELEMENT;
const PREBUILT_INDEX_RECORD_BYTES =
  DOCUMENT_INDEX_BYTES + LANGUAGE_INDEX_BYTES + SCALE_BYTES + EMBED_DIM;
const PREBUILT_INDEX_UPSERT_BYTES = 256 * 1024;
const PREBUILT_INDEX_BATCH_RECORDS = Math.floor(
  PREBUILT_INDEX_UPSERT_BYTES / PREBUILT_INDEX_RECORD_BYTES,
);
const PREBUILT_INDEX_METADATA = require("../assets/search-index.json");
const PREBUILT_INDEX_ASSET = require("../assets/search-index.bin");
const PREBUILT_INDEX_ASSET_INSTANCE = Asset.fromModule(PREBUILT_INDEX_ASSET);

export const INDEX_VERSION = 5;
const SEARCH_LANGUAGES = ["arabic", "english", "pashto", "dari"];

const HADITH_COLLECTION_NAMES = {
  bukhari: "Sahih Bukhari",
  muslim: "Sahih Muslim",
  tirmidhi: "Jami at-Tirmidhi",
  "abi-dawud": "Sunan Abi Dawud",
  "an-nasai": "Sunan an-Nasai",
  "ibn-majah": "Sunan Ibn Majah",
  jawami_al_kalim: "Jawami al-Kalim",
};

// ─── Helpers ────────────────────────────────────────────────────────────────

const normalizeEmbeddingText = (text) => {
  if (typeof text !== "string") return "";
  return text.replace(/\s+/g, " ").trim();
};

const embedSearchQuery = async (query, embedder) => {
  const chunks = splitSearchQuery(query);
  const inputs = chunks.map(EmbeddingTask.searchQuery);
  let vectors;

  if (inputs.length === 1) {
    vectors = [await embedder.embed(inputs[0], EMBED_OPTIONS)];
  } else if (typeof embedder.embedBatch === "function") {
    vectors = await embedder.embedBatch(inputs, EMBED_OPTIONS);
  } else {
    vectors = await Promise.all(
      inputs.map((input) => embedder.embed(input, EMBED_OPTIONS)),
    );
  }

  return averageSearchVectors(vectors);
};

const waitForUi = (ms = 8) =>
  new Promise((resolve) => {
    if (ms === 0 && typeof globalThis.requestAnimationFrame === "function") {
      globalThis.requestAnimationFrame(() => resolve());
      return;
    }
    setTimeout(resolve, ms);
  });

const isQdrantWouldBlockError = (error) =>
  String(error?.message || error).includes("WouldBlock");

const loadPersistedShard = async (path) => {
  let lastError;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      return loadShard(path);
    } catch (error) {
      lastError = error;
      if (!isQdrantWouldBlockError(error) || attempt === 2) {
        throw error;
      }
      await waitForUi(40 * (attempt + 1));
    }
  }
  throw lastError;
};

const getIndexDirectory = () =>
  new Directory(Paths.document, SEARCH_INDEX_DIRECTORY);

const getNativePath = (uri) =>
  decodeURIComponent(uri.replace(/^file:\/\//, ""));

const getIndexMetadataFile = () =>
  new File(Paths.document, SEARCH_INDEX_METADATA_FILE);

let searchShard = null;
let embeddingIndexLoaded = false;
let embeddingIndexLoadPromise = null;
let embeddingIndexProgressCallbacks = new Set();
let prebuiltAssetPromise = null;

export const hasPersistedSearchIndex = () =>
  getIndexDirectory().exists && getIndexMetadataFile().exists;

export const preloadSearchIndexAsset = () => {
  if (!prebuiltAssetPromise) {
    prebuiltAssetPromise = PREBUILT_INDEX_ASSET_INSTANCE.downloadAsync()
      .then(() => {
        if (!PREBUILT_INDEX_ASSET_INSTANCE.localUri) {
          throw new Error("Prebuilt search index asset is unavailable locally");
        }
        return new File(PREBUILT_INDEX_ASSET_INSTANCE.localUri).bytes();
      })
      .catch((error) => {
        prebuiltAssetPromise = null;
        throw error;
      });
  }
  return prebuiltAssetPromise;
};

const closeSearchShard = () => {
  if (!searchShard) return;
  searchShard.close();
  searchShard = null;
};

const removePersistedIndex = () => {
  closeSearchShard();
  const directory = getIndexDirectory();
  if (directory.exists) directory.delete();
  const metadataFile = getIndexMetadataFile();
  if (metadataFile.exists) metadataFile.delete();
};

const getIndexMetadata = (docs) => {
  const [fingerprintHigh, fingerprintLow] = getIndexFingerprint(docs);
  return {
    version: INDEX_VERSION,
    documentCount: docs.length,
    fingerprintHigh,
    fingerprintLow,
  };
};

const getCorpusIndexMetadata = (corpus) => {
  if (!corpus.indexMetadata) {
    corpus.indexMetadata = getIndexMetadata(corpus.all);
  }
  return corpus.indexMetadata;
};

const getCorpusTranslationCount = (corpus) => {
  if (!Number.isSafeInteger(corpus.translationCount)) {
    corpus.translationCount = corpus.all.reduce(
      (count, doc) =>
        count +
        SEARCH_LANGUAGES.filter((language) => doc.translations[language])
          .length,
      0,
    );
  }
  return corpus.translationCount;
};

export const getPrebuiltIndexMetadata = (corpus) => ({
  ...getCorpusIndexMetadata(corpus),
  vectorCount: PREBUILT_INDEX_METADATA?.count || 0,
});

export const getPrebuiltIndexVectorCount = () =>
  Number.isSafeInteger(PREBUILT_INDEX_METADATA?.count)
    ? PREBUILT_INDEX_METADATA.count
    : 0;

const createSearchShard = () => {
  const directory = getIndexDirectory();
  directory.create({ intermediates: true, idempotent: true });
  const shard = createShard(getNativePath(directory.uri), {
    vectors: { "": { size: EMBED_DIM, distance: "Cosine" } },
    hnsw_config: { m: 16, ef_construct: 100 },
    optimizers: { indexing_threshold: 10000 },
    wal_options: mobileWalDefaults(),
    max_search_threads: 2,
  });
  shard.createFieldIndex("type", "keyword");
  shard.createFieldIndex("language", "keyword");
  return shard;
};

// ─── Corpus ─────────────────────────────────────────────────────────────────

let corpusCache = null;
let corpusBuildPromise = null;
let jawamiCache = null;

const loadJawami = () => {
  if (jawamiCache) return jawamiCache;
  try {
    jawamiCache = require("../assets/Hadiths/jawami_al_kalim.json");
  } catch {
    jawamiCache = [];
  }
  if (!Array.isArray(jawamiCache)) jawamiCache = [];
  return jawamiCache;
};

/**
 * Build (once) the full search corpus. Each doc is a logical entity carrying
 * all of its translations. The build is chunked with `await` yields between
 * heavy JSON loads so the UI thread stays responsive.
 */
export function buildSearchCorpus(onProgress) {
  if (corpusCache) {
    if (typeof onProgress === "function") onProgress(1, 1);
    return Promise.resolve(corpusCache);
  }
  if (!corpusBuildPromise) {
    corpusBuildPromise = buildCorpusInternal(onProgress);
  }
  return corpusBuildPromise;
}

async function buildCorpusInternal(onProgress) {
  const report = (done, total) => {
    if (typeof onProgress === "function") onProgress(done, total);
  };

  const surahByName = new Map(getSurahNames().map((s) => [s.index, s]));

  // ── Quran: merge the four translations into one doc per verse ─────────────
  const quranByLang = {};
  const quranLangs = ["arabic", "english", "pashto", "dari"];
  for (const lang of quranLangs) {
    quranByLang[lang] = getQuranVerses(lang);
    await waitForUi(0);
  }

  const quranMap = new Map();
  for (const verse of quranByLang.arabic) {
    quranMap.set(verse.id, {
      surah: verse.surah,
      ayah: verse.ayah,
      arabic: verse.verse || "",
      english: "",
      pashto: "",
      dari: "",
    });
  }
  for (const lang of ["english", "pashto", "dari"]) {
    for (const verse of quranByLang[lang]) {
      const entry = quranMap.get(verse.id);
      if (entry) entry[lang] = verse.verse || "";
    }
  }

  const quranDocs = [];
  for (const [id, v] of quranMap) {
    const surahMeta = surahByName.get(v.surah) || {
      name: `Surah ${v.surah}`,
      tname: "",
    };
    quranDocs.push({
      type: "quran",
      id: `quran-${id}`,
      verseId: id,
      surahId: v.surah,
      ayah: v.ayah,
      translations: {
        arabic: v.arabic,
        english: v.english,
        pashto: v.pashto,
        dari: v.dari,
      },
      surahName: surahMeta.name || `Surah ${v.surah}`,
      surahTname: surahMeta.tname || "",
    });
  }

  report(1, 8);

  // ── Hadith: six collections, Arabic + English merged per hadith ────────────
  const hadithDocs = [];
  const collectionIds = getHadithCollectionIds();

  for (let ci = 0; ci < collectionIds.length; ci += 1) {
    const collection = collectionIds[ci];
    const arabicList = getAllHadiths(collection, "arabic");
    await waitForUi(0);
    const englishList = getAllHadiths(collection, "english");
    await waitForUi(0);

    const englishByKey = new Map();
    for (const hadith of englishList) {
      englishByKey.set(
        `${String(hadith?.reference?.book ?? "")}-${getHadithId(hadith)}`,
        hadith,
      );
    }

    const books = getHadithBooks(collection, "english");
    const bookNameById = new Map(
      books.map((b) => [String(b.bookNumber), b.bookName]),
    );
    const collectionName = HADITH_COLLECTION_NAMES[collection];

    arabicList.forEach((hadith, index) => {
      const hadithId = getHadithId(hadith);
      const bookNumber = String(hadith?.reference?.book ?? "");
      const english = englishByKey.get(`${bookNumber}-${hadithId}`);
      hadithDocs.push({
        type: "hadith",
        id: `hadith-${collection}-${bookNumber}-${hadithId || index}`,
        collection,
        collectionName,
        bookNumber,
        hadithId,
        translations: {
          arabic: hadith?.text || "",
          english: english?.text || "",
        },
        bookName: bookNameById.get(bookNumber) || `Book ${bookNumber}`,
      });
    });

    report(ci + 2, 8);
  }

  // ── Jawami' al-Kalim ──────────────────────────────────────────────────────
  for (const item of loadJawami()) {
    hadithDocs.push({
      type: "hadith",
      id: `jawami-${item?.id ?? ""}`,
      collection: "jawami_al_kalim",
      collectionName: HADITH_COLLECTION_NAMES.jawami_al_kalim,
      bookNumber: null,
      hadithId: String(item?.id ?? ""),
      translations: {
        arabic: item?.arabic || "",
        english: item?.english || "",
        pashto: item?.pashto || "",
        dari: item?.dari || "",
      },
      bookName: HADITH_COLLECTION_NAMES.jawami_al_kalim,
      embedding: null,
    });
  }

  report(8, 8);

  corpusCache = {
    quran: quranDocs,
    hadith: hadithDocs,
    all: [...quranDocs, ...hadithDocs],
  };
  return corpusCache;
}

// ─── Index identity ─────────────────────────────────────────────────────────
//
// The same language-independent text selection is used by the laptop index
// generator and determines whether the bundled index matches the corpus.

const embedTitleFor = (doc) =>
  doc.type === "quran"
    ? doc.surahName
    : doc.collectionName || doc.bookName || "";

export const getSearchDocumentEmbeddingInput = (doc, language) => ({
  title: normalizeEmbeddingText(embedTitleFor(doc)),
  text: normalizeEmbeddingText(doc.translations[language]),
});

const getIndexFingerprint = (docs) => {
  let first = 0x811c9dc5;
  let second = 0x9e3779b9;
  const update = (text) => {
    for (let i = 0; i < text.length; i += 1) {
      const code = text.charCodeAt(i);
      first = Math.imul(first ^ code, 0x01000193);
      second = Math.imul(second ^ code, 0x85ebca6b);
    }
    first = Math.imul(first ^ 0xff, 0x01000193);
    second = Math.imul(second ^ 0xff, 0x85ebca6b);
  };

  for (const doc of docs) {
    update(doc.id);
    update(doc.type);
    update(normalizeEmbeddingText(embedTitleFor(doc)));
    for (const language of SEARCH_LANGUAGES) {
      update(language);
      update(normalizeEmbeddingText(doc.translations[language]));
    }
  }

  return [first >>> 0, second >>> 0];
};

async function loadPrebuiltEmbeddingIndex(corpus, onProgress) {
  const docs = corpus.all;
  const expectedMetadata = getCorpusIndexMetadata(corpus);
  const expectedTranslationCount = getCorpusTranslationCount(corpus);
  const metadata = PREBUILT_INDEX_METADATA;
  if (
    metadata?.formatVersion !== PREBUILT_INDEX_FORMAT_VERSION ||
    metadata?.indexVersion !== expectedMetadata.version ||
    metadata?.dimension !== EMBED_DIM ||
    metadata?.recordBytes !== PREBUILT_INDEX_RECORD_BYTES ||
    metadata?.documentCount !== expectedMetadata.documentCount ||
    metadata?.translationCount !== expectedTranslationCount ||
    metadata?.maxInputTokens !== MODEL_INPUT_TOKEN_LIMIT ||
    !Number.isSafeInteger(metadata?.count) ||
    metadata.count < 1 ||
    JSON.stringify(metadata?.languages) !== JSON.stringify(SEARCH_LANGUAGES) ||
    metadata?.fingerprintHigh !== expectedMetadata.fingerprintHigh ||
    metadata?.fingerprintLow !== expectedMetadata.fingerprintLow
  ) {
    throw new Error(
      "Bundled search index is missing or stale. Run bash scripts/rebuild-search-index.sh.",
    );
  }

  try {
    const bytes = await preloadSearchIndexAsset();
    const expectedByteLength = metadata.count * PREBUILT_INDEX_RECORD_BYTES;
    if (bytes.byteLength !== expectedByteLength) {
      throw new Error(
        `Prebuilt search index has ${bytes.byteLength} bytes; expected ${expectedByteLength}`,
      );
    }

    removePersistedIndex();
    searchShard = createSearchShard();
    const indexedTranslations = new Set();
    const dataView = new DataView(
      bytes.buffer,
      bytes.byteOffset,
      bytes.byteLength,
    );
    for (
      let start = 0;
      start < metadata.count;
      start += PREBUILT_INDEX_BATCH_RECORDS
    ) {
      const end = Math.min(
        start + PREBUILT_INDEX_BATCH_RECORDS,
        metadata.count,
      );
      const points = [];
      for (let index = start; index < end; index += 1) {
        const recordOffset = index * PREBUILT_INDEX_RECORD_BYTES;
        const documentIndex = dataView.getUint32(recordOffset, true);
        const languageIndex = dataView.getUint8(
          recordOffset + DOCUMENT_INDEX_BYTES,
        );
        const scaleOffset =
          recordOffset + DOCUMENT_INDEX_BYTES + LANGUAGE_INDEX_BYTES;
        const scale = dataView.getFloat32(scaleOffset, true);
        const language = SEARCH_LANGUAGES[languageIndex];
        const doc = docs[documentIndex];
        if (
          !Number.isSafeInteger(documentIndex) ||
          !doc ||
          !language ||
          !doc.translations[language]
        ) {
          throw new Error(
            `Prebuilt vector ${index} has an invalid document reference`,
          );
        }
        if (!Number.isFinite(scale) || scale <= 0) {
          throw new Error(`Prebuilt vector ${index} has an invalid scale`);
        }

        const quantized = new Int8Array(
          bytes.buffer,
          bytes.byteOffset + scaleOffset + SCALE_BYTES,
          EMBED_DIM,
        );
        const vector = new Array(EMBED_DIM);
        for (let dimension = 0; dimension < EMBED_DIM; dimension += 1) {
          vector[dimension] = quantized[dimension] * scale;
        }
        points.push({
          id: index + 1,
          vector,
          payload: {
            type: doc.type,
            documentIndex,
            language,
          },
        });
        indexedTranslations.add(`${documentIndex}:${language}`);
      }

      searchShard.upsert(points);
      if (typeof onProgress === "function") onProgress(end, metadata.count);
      await waitForUi(0);
    }

    if (indexedTranslations.size !== expectedTranslationCount) {
      throw new Error("Prebuilt search index is missing translation passages");
    }
    if (searchShard.count() !== metadata.count) {
      throw new Error("Imported prebuilt search index is incomplete");
    }
    searchShard.optimize();
    searchShard.flush();

    const metadataFile = getIndexMetadataFile();
    metadataFile.create({ overwrite: true, intermediates: true });
    await metadataFile.write(
      JSON.stringify({ ...expectedMetadata, vectorCount: metadata.count }),
    );
    return true;
  } catch (error) {
    removePersistedIndex();
    throw error;
  }
}

/**
 * Load the persisted Qdrant shard or import its bundled prebuilt vectors.
 * Throws when the bundled index is invalid; the app never embeds the corpus.
 */
export async function loadEmbeddingIndex(corpus, onProgress) {
  if (embeddingIndexLoaded && searchShard) {
    if (typeof onProgress === "function") {
      const vectorCount = getPrebuiltIndexMetadata(corpus).vectorCount;
      onProgress(vectorCount, vectorCount);
    }
    return true;
  }
  if (typeof onProgress === "function") {
    embeddingIndexProgressCallbacks.add(onProgress);
  }
  if (embeddingIndexLoadPromise) {
    return embeddingIndexLoadPromise.finally(() => {
      if (typeof onProgress === "function") {
        embeddingIndexProgressCallbacks.delete(onProgress);
      }
    });
  }

  const reportProgress = (done, total) => {
    for (const callback of embeddingIndexProgressCallbacks) {
      callback(done, total);
    }
  };

  embeddingIndexLoadPromise = loadEmbeddingIndexInternal(corpus, reportProgress)
    .then((loaded) => {
      embeddingIndexLoaded = loaded;
      return loaded;
    })
    .finally(() => {
      embeddingIndexProgressCallbacks.clear();
      embeddingIndexLoadPromise = null;
    });

  return embeddingIndexLoadPromise;
}

async function loadEmbeddingIndexInternal(corpus, onProgress) {
  try {
    const directory = getIndexDirectory();
    const metadataFile = getIndexMetadataFile();
    if (!directory.exists || !metadataFile.exists) {
      removePersistedIndex();
      return loadPrebuiltEmbeddingIndex(corpus, onProgress);
    }

    const storedMetadata = JSON.parse(await metadataFile.text());
    const expectedMetadata = getCorpusIndexMetadata(corpus);
    if (
      storedMetadata?.version !== expectedMetadata.version ||
      storedMetadata?.documentCount !== expectedMetadata.documentCount ||
      !Number.isSafeInteger(storedMetadata?.vectorCount) ||
      storedMetadata.vectorCount < 1 ||
      storedMetadata?.fingerprintHigh !== expectedMetadata.fingerprintHigh ||
      storedMetadata?.fingerprintLow !== expectedMetadata.fingerprintLow
    ) {
      removePersistedIndex();
      return loadPrebuiltEmbeddingIndex(corpus, onProgress);
    }

    closeSearchShard();
    if (typeof onProgress === "function") {
      onProgress(0, storedMetadata.vectorCount);
    }
    await waitForUi(0);
    searchShard = await loadPersistedShard(getNativePath(directory.uri));
    if (searchShard.count() !== storedMetadata.vectorCount) {
      removePersistedIndex();
      return loadPrebuiltEmbeddingIndex(corpus, onProgress);
    }

    if (typeof onProgress === "function") {
      onProgress(storedMetadata.vectorCount, storedMetadata.vectorCount);
    }
    return true;
  } catch (error) {
    if (!isQdrantWouldBlockError(error)) {
      console.warn(
        "[Search] persisted Qdrant index could not be loaded",
        error,
      );
    }
    removePersistedIndex();
    return loadPrebuiltEmbeddingIndex(corpus, onProgress);
  }
}

// ─── Display resolution ─────────────────────────────────────────────────────

const resolveQuranText = (doc, language) =>
  language === "arabic" ? "" : doc.translations[language] || "";

const resolveHadith = (doc, language) => {
  if (language === "arabic") {
    return { text: doc.translations.arabic || "", language: "arabic" };
  }
  if (doc.translations[language]) {
    return { text: doc.translations[language], language };
  }
  if (doc.translations.english) {
    return { text: doc.translations.english, language: "english" };
  }
  return { text: doc.translations.arabic || "", language: "arabic" };
};

/** Convert `{ doc, score }` matches into the shape the result cards expect. */
export function toResultViewModels(scored, language) {
  return scored.map(({ doc, score }) => {
    if (doc.type === "quran") {
      return {
        type: "quran",
        id: doc.id,
        verseId: doc.verseId,
        surahId: doc.surahId,
        ayah: doc.ayah,
        arabic: doc.translations.arabic || "",
        translation: resolveQuranText(doc, language),
        translationLanguage: language,
        surahName: doc.surahName,
        surahTname: doc.surahTname,
        score,
      };
    }

    const resolved = resolveHadith(doc, language);
    return {
      type: "hadith",
      id: doc.id,
      collection: doc.collection,
      collectionName: doc.collectionName,
      bookNumber: doc.bookNumber,
      hadithId: doc.hadithId,
      text: resolved.text,
      bookName: doc.bookName,
      contentLanguage: resolved.language,
      score,
    };
  });
}

// ─── Semantic search ────────────────────────────────────────────────────────

/**
 * Embed the query and rank matching documents with Qdrant's HNSW index.
 * Returns at most MAX_RESULTS view models.
 */
export async function searchSemantic(
  query,
  corpus,
  embedder,
  filter,
  searchLanguage,
) {
  const q = normalizeSearchQuery(query);
  if (!q || q.length < MIN_QUERY_LENGTH || !embedder || !embedder.isReady?.()) {
    return [];
  }
  const resultLanguage = normalizeSearchLanguage(searchLanguage);
  if (!resultLanguage) {
    throw new Error(`Unsupported search language: ${searchLanguage}`);
  }

  const queryVector = await embedSearchQuery(q, embedder);

  const dim = queryVector.length;
  if (dim !== EMBED_DIM || !queryVector.every(Number.isFinite)) {
    throw new Error("Query embedding has an invalid dimension or value");
  }

  if (!searchShard) {
    throw new Error("Qdrant search index is unavailable");
  }

  const vector = Array.from(queryVector);
  const allMatches = [];
  for (const language of SEARCH_LANGUAGES) {
    const must = [{ key: "language", match: { value: language } }];
    if (filter === "quran" || filter === "hadith") {
      must.push({ key: "type", match: { value: filter } });
    }
    const matches = searchShard.search({
      vector,
      limit: SEARCH_CANDIDATES_PER_LANGUAGE,
      with_payload: true,
      score_threshold: SEMANTIC_MIN_SCORE,
      params: { hnsw_ef: SEARCH_HNSW_EF },
      filter: { must },
    });

    for (const match of matches) {
      const documentIndex = match.payload?.documentIndex;
      if (
        !Number.isSafeInteger(documentIndex) ||
        match.payload?.language !== language ||
        !Number.isFinite(match.score)
      ) {
        throw new Error(
          `Qdrant returned an invalid ${language} document reference`,
        );
      }
      allMatches.push({ documentIndex, score: match.score });
    }
  }

  const scored = mergeSearchMatches(allMatches, corpus.all, MAX_RESULTS);
  return toResultViewModels(scored, resultLanguage);
}

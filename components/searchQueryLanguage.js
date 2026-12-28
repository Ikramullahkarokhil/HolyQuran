const SEARCH_LANGUAGES = ["english", "pashto", "dari", "arabic"];
const SEARCH_QUERY_CHUNK_CHARS = 192;
const SEARCH_QUERY_OVERLAP_CHARS = 32;
const SEARCH_QUERY_MAX_CHUNKS = 16;

const normalizeSearchLanguage = (language) =>
  SEARCH_LANGUAGES.includes(language) ? language : null;

const getSearchLanguageForAppLocale = (locale) => {
  const normalizedLocale = String(locale || "")
    .toLowerCase()
    .split("-")[0];
  if (normalizedLocale === "pa" || normalizedLocale === "ps") return "pashto";
  if (normalizedLocale === "da" || normalizedLocale === "fa") return "dari";
  if (normalizedLocale === "ar") return "arabic";
  return "english";
};

const normalizeSearchQuery = (query) =>
  String(query || "")
    .replace(/\s+/g, " ")
    .trim();

const splitSearchQuery = (
  query,
  {
    chunkChars = SEARCH_QUERY_CHUNK_CHARS,
    overlapChars = SEARCH_QUERY_OVERLAP_CHARS,
    maxChunks = SEARCH_QUERY_MAX_CHUNKS,
  } = {},
) => {
  const normalized = normalizeSearchQuery(query);
  if (!normalized) return [];
  if (
    !Number.isSafeInteger(chunkChars) ||
    chunkChars < 1 ||
    !Number.isSafeInteger(overlapChars) ||
    overlapChars < 0 ||
    overlapChars >= chunkChars ||
    !Number.isSafeInteger(maxChunks) ||
    maxChunks < 1
  ) {
    throw new Error("Invalid search query chunk settings");
  }
  if (normalized.length <= chunkChars) return [normalized];

  const chunks = [];
  let start = 0;
  while (start < normalized.length && chunks.length < maxChunks) {
    let end = Math.min(start + chunkChars, normalized.length);
    if (end < normalized.length) {
      const wordBoundary = normalized.lastIndexOf(" ", end);
      if (wordBoundary > start + Math.floor(chunkChars / 2)) {
        end = wordBoundary;
      }
    }

    const chunk = normalized.slice(start, end).trim();
    if (chunk) chunks.push(chunk);
    if (end >= normalized.length) break;

    const overlapStart = Math.max(start, end - overlapChars);
    const overlapBoundary = normalized.indexOf(" ", overlapStart);
    start =
      overlapBoundary >= 0 && overlapBoundary < end
        ? overlapBoundary + 1
        : end - overlapChars;
  }

  return chunks;
};

module.exports = {
  SEARCH_LANGUAGES,
  normalizeSearchLanguage,
  getSearchLanguageForAppLocale,
  normalizeSearchQuery,
  splitSearchQuery,
};

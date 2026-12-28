const assert = require("node:assert/strict");
const {
  SEARCH_LANGUAGES,
  normalizeSearchLanguage,
  getSearchLanguageForAppLocale,
  normalizeSearchQuery,
  splitSearchQuery,
} = require("../components/searchQueryLanguage");

assert.deepEqual(SEARCH_LANGUAGES, ["english", "pashto", "dari", "arabic"]);
assert.equal(normalizeSearchLanguage("pashto"), "pashto");
assert.equal(normalizeSearchLanguage("unsupported"), null);
assert.equal(getSearchLanguageForAppLocale("pa"), "pashto");
assert.equal(getSearchLanguageForAppLocale("da"), "dari");
assert.equal(getSearchLanguageForAppLocale("ar"), "arabic");
assert.equal(getSearchLanguageForAppLocale("en"), "english");
assert.equal(
  normalizeSearchQuery("  a   long\nquery  "),
  "a long query",
);

const longQuery = Array.from({ length: 90 }, (_, index) => `word${index}`).join(
  " ",
);
const chunks = splitSearchQuery(longQuery);
assert.ok(chunks.length > 1);
assert.ok(chunks.every((chunk) => chunk.length <= 192));

const reconstructed = chunks[0].split(" ");
for (const chunk of chunks.slice(1)) {
  const words = chunk.split(" ");
  let overlap = 0;
  for (
    let candidate = 1;
    candidate <= Math.min(reconstructed.length, words.length);
    candidate += 1
  ) {
    if (
      reconstructed.slice(-candidate).every(
        (word, index) => word === words[index],
      )
    ) {
      overlap = candidate;
    }
  }
  reconstructed.push(...words.slice(overlap));
}
assert.deepEqual(reconstructed, longQuery.split(" "));

assert.deepEqual(splitSearchQuery("short query"), ["short query"]);
assert.deepEqual(splitSearchQuery(""), []);

console.log("Search language selector tests passed");

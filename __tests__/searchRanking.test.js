const assert = require("node:assert/strict");
const { mergeSearchMatches } = require("../components/searchRanking");

const documents = [{ id: "verse-1" }, { id: "hadith-1" }, { id: "verse-2" }];
const matches = mergeSearchMatches(
  [
    { documentIndex: 0, score: 0.41 },
    { documentIndex: 1, score: 0.72 },
    { documentIndex: 0, score: 0.83 },
    { documentIndex: 2, score: 0.51 },
  ],
  documents,
  2,
);

assert.deepEqual(
  matches.map(({ doc, score }) => [doc.id, score]),
  [
    ["verse-1", 0.83],
    ["hadith-1", 0.72],
  ],
);
assert.throws(
  () => mergeSearchMatches([{ documentIndex: 10, score: 0.9 }], documents, 10),
  /invalid document reference or score/,
);
assert.throws(
  () => mergeSearchMatches([{ documentIndex: 0, score: Number.NaN }], documents, 10),
  /invalid document reference or score/,
);

console.log("Search result merging tests passed");

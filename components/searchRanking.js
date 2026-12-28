function mergeSearchMatches(matches, documents, limit) {
  const bestByDocument = new Map();
  for (const match of matches) {
    const documentIndex = match.documentIndex;
    const doc = documents[documentIndex];
    if (
      !Number.isSafeInteger(documentIndex) ||
      !doc ||
      !Number.isFinite(match.score)
    ) {
      throw new Error("Search returned an invalid document reference or score");
    }

    const previous = bestByDocument.get(documentIndex);
    if (!previous || match.score > previous.score) {
      bestByDocument.set(documentIndex, { doc, score: match.score });
    }
  }

  return [...bestByDocument.values()]
    .sort((left, right) => right.score - left.score)
    .slice(0, limit);
}

module.exports = { mergeSearchMatches };

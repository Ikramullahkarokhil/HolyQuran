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

function averageSearchVectors(vectors) {
  if (!Array.isArray(vectors) || vectors.length === 0) {
    throw new Error("Search query embedding is missing");
  }

  const dimension = vectors[0]?.length;
  if (!Number.isSafeInteger(dimension) || dimension < 1) {
    throw new Error("Search query embedding has an invalid dimension");
  }

  const average = new Float32Array(dimension);
  for (const vector of vectors) {
    if (
      !vector ||
      vector.length !== dimension ||
      !Array.from(vector).every(Number.isFinite)
    ) {
      throw new Error("Search query embedding has an invalid value");
    }
    for (let index = 0; index < dimension; index += 1) {
      average[index] += vector[index] / vectors.length;
    }
  }

  let norm = 0;
  for (const value of average) norm += value * value;
  norm = Math.sqrt(norm);
  if (!Number.isFinite(norm) || norm === 0) {
    throw new Error("Search query embedding has a zero norm");
  }

  for (let index = 0; index < dimension; index += 1) {
    average[index] /= norm;
  }
  return average;
}

module.exports = { mergeSearchMatches, averageSearchVectors };

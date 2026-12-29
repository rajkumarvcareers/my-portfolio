export type Tokens = (text: string) => string[];
function frequencies(tokens: string[]) {
  const histogram = new Map<string, number>();
  for (const token of tokens) histogram.set(token, 1 + (histogram.get(token) ?? 0));
  return histogram;
}
type Vector = Map<string, number>;
export function cosine(left: Vector, right: Vector) {
  let score = 0;
  for (const [word, weight] of left) score += weight * (right.get(word) ?? 0);
  return score;
}
// Portfolio uses logarithmic TF. The teaching lab displays raw frequency weights.
export function fit(corpus: string[], tokenize: Tokens, logarithmic = true) {
  const documents = corpus.map((text) => frequencies(tokenize(text)));
  const counts = frequencies(documents.flatMap((doc) => Array.from(doc.keys())));
  function normalize(words: Vector) {
    const vector: Vector = new Map();
    let lengthSquared = 0;
    for (const [word, frequency] of words) {
      if (!logarithmic && !counts.has(word)) continue;
      const idf = 1 + Math.log((corpus.length + 1) / (1 + (counts.get(word) ?? 0)));
      const weight = idf * (logarithmic ? 1 + Math.log(frequency) : frequency);
      vector.set(word, weight);
      lengthSquared += weight * weight;
    }
    const length = Math.sqrt(lengthSquared) || 1;
    for (const [word, value] of vector) vector.set(word, value / length);
    return vector;
  }
  return {
    vocabulary: [...counts.keys()],
    vectors: documents.map(normalize),
    embed: (text: string) => normalize(frequencies(tokenize(text))),
  };
}

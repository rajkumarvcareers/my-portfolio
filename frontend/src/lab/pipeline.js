import { fit, cosine } from '../../../shared/vectors.ts';
const stop = new Set(
  'a an the is are of to in for and or how what does do why with as it can use'.split(' '),
);
const tokenize = (text) =>
  (text.toLowerCase().match(/[a-z0-9]+/g) || []).filter((word) => !stop.has(word));
export function chunk(text) {
  const rows = [];
  for (const paragraph of text.split(/\n\s*\n/)) {
    const words = paragraph.trim().split(/\s+/).filter(Boolean);
    for (let i = 0; i < words.length; i += 70)
      rows.push({
        id: 'DOC-' + String(rows.length + 1).padStart(2, '0'),
        text: words.slice(i, i + 70).join(' '),
      });
  }
  return rows;
}
export function pipeline(text, question, limit) {
  if (!text.trim() || !question.trim()) throw Error('Enter documents and a question');
  if (text.trim().length > 16000 || question.trim().length > 1000)
    throw Error('Input too long (16k text / 1k query)');
  const data = { outputs: [], elapsed: 0 };
  const sample = (vector) =>
    data.index.vocabulary
      .slice(0, 10)
      .map((term) => (vector.get(term) || 0).toFixed(3))
      .join(', ');
  const steps = [
    () => {
      data.source = text.trim().replaceAll('\r', '');
      return data.source.length + ' characters accepted\n\n' + data.source.slice(0, 280);
    },
    () => {
      data.rows = chunk(data.source);
      return data.rows
        .map((row) => row.id + ' · ' + row.text.split(' ').length + ' words\n' + row.text)
        .join('\n\n');
    },
    () => {
      data.index = fit(
        data.rows.map((row) => row.text),
        tokenize,
        false,
      );
      return (
        data.index.vocabulary.length +
        ' TF-IDF dimensions\nFirst normalized vector (first 10 values):\n' +
        sample(data.index.vectors[0])
      );
    },
    () =>
      data.rows.length +
      ' vectors indexed in local memory\nIDs: ' +
      data.rows.map((row) => row.id).join(', '),
    () => {
      data.query = data.index.embed(question.trim());
      return 'Query: ' + question.trim() + '\nVector (first 10 values): ' + sample(data.query);
    },
    () => {
      data.matches = data.rows
        .map((row, i) => ({ ...row, score: cosine(data.query, data.index.vectors[i]) }))
        .filter((row) => row.score > 0)
        .sort((a, b) => b.score - a.score)
        .slice(0, limit);
      return (
        data.matches
          .map((d) => d.id + ' · cosine ' + d.score.toFixed(3) + '\n' + d.text)
          .join('\n\n') || 'No matching evidence.'
      );
    },
    () => {
      data.answer =
        data.matches.map((row) => row.text + ' [' + row.id + ']').join('\n\n') ||
        'Insufficient matching evidence to answer this question.';
      return (
        'SIMULATED GENERATION — extractive response.\n\nContext: ' +
        data.matches.map((row) => row.id).join(', ') +
        '\n\n' +
        data.answer
      );
    },
    () => data.answer,
  ];
  return {
    data,
    next() {
      const start = performance.now(),
        step = steps[data.outputs.length];
      if (!step) throw Error('Pipeline complete');
      data.outputs.push(step());
      const duration = performance.now() - start;
      data.elapsed += duration;
      return duration;
    },
  };
}

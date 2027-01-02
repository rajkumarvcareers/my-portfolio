import fs from 'node:fs';
import { resolveAnswer } from '../frontend/src/chat/answers.js';
let calls = 0;
globalThis.fetch = async () => {
  calls++;
  return new Response('', { status: 503 });
};
const results = [];
for (const line of fs
  .readFileSync(new URL('./attributes.txt', import.meta.url), 'utf8')
  .trim()
  .split('\n')) {
  const [kind, input, expect, exclude] = line.split('|');
  for (const mode of ['local', '503']) {
    let prior = '',
      r;
    for (const q of input.split('>')) {
      calls = 0;
      r = await resolveAnswer(
        q,
        prior,
        mode === 'local' ? '' : '/api/chat',
        new AbortController().signal,
        () => {},
      );
      prior = r.state || r.context || '';
    }
    const pass =
      expect.split(';').every((p) => new RegExp(p, 'i').test(r.answer)) &&
      !exclude.split(';').some((p) => new RegExp(p, 'i').test(r.answer)) &&
      (['duties', 'other'].includes(kind) || !calls);
    results.push({
      kind,
      input,
      expect,
      exclude,
      mode,
      answer: r.answer,
      ids: r.rows.map((x) => x.id),
      calls,
      pass,
    });
    if (!pass && mode === '503') console.log(input, r.answer.slice(0, 80), calls);
  }
}
if (process.argv[2]) fs.writeFileSync(process.argv[2], JSON.stringify(results));
console.log(results.filter((x) => x.pass).length, results.length);
if (results.some((r) => !r.pass)) process.exitCode = 1;

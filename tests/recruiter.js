import fs from 'node:fs';
import { resolveAnswer } from '../frontend/src/chat/answers.js';
const rows = [];
let calls = 0;
globalThis.fetch = async () => {
  calls++;
  return new Response('', { status: 503 });
};
for (const line of fs
  .readFileSync(new URL('./recruiter.txt', import.meta.url), 'utf8')
  .trim()
  .split('\n')) {
  const [area, input, want, avoid] = line.split('|');
  for (const mode of ['local', 'offline']) {
    let state = '',
      r;
    calls = 0;
    for (const q of input.replaceAll('\\n', '\n').split('>')) {
      r = await resolveAnswer(
        q,
        state,
        mode === 'offline' ? '/api/chat' : '',
        new AbortController().signal,
        () => {},
      );
      state = r.state || r.context || '';
    }
    const answer = r.answer;
    const pass =
      want.split(';').every((p) => new RegExp(p, 'i').test(answer)) &&
      !new RegExp(avoid + '|Portfolio excerpts|\\\\[\\\\d+\\\\]', 'i').test(answer) &&
      !calls;
    if (!pass && mode === 'offline') console.log(input, answer.slice(0, 140), calls);
    rows.push({ area, input, mode, want, avoid, answer, calls, pass });
  }
}
if (process.argv[2]) fs.writeFileSync(process.argv[2], JSON.stringify(rows));
console.log(rows.filter((r) => r.pass).length, '/', rows.length);
if (rows.some((r) => !r.pass)) process.exitCode = 1;

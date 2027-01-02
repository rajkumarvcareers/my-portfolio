// Fixed calendar checkpoint for both the pre-change and candidate builds.
import fs from 'node:fs';
import { resolveAnswer } from '../frontend/src/chat/answers.js';
import { fileURLToPath } from 'node:url';
const NativeDate = Date;
globalThis.Date = class extends NativeDate {
  constructor(...args) {
    super(...(args.length ? args : ['2027-01-02T00:00:00Z']));
  }
};
const cases = fs
  .readFileSync(fileURLToPath(new URL('routing-cases.txt', import.meta.url)), 'utf8')
  .split('\n')
  .filter((s) => s && !s.startsWith('#'));
const results = [];
let calls = 0;
globalThis.fetch = async () => {
  calls++;
  return new Response('', { status: 503 });
};
for (const line of cases) {
  const [group, input, expected, avoid] = line.split('|');
  for (const mode of ['offline', '503']) {
    let state = '',
      r;
    for (const q of input.split('>')) {
      calls = 0;
      r = await resolveAnswer(
        q,
        state,
        mode === 'offline' ? '' : '/api/chat',
        new AbortController().signal,
        () => {},
      );
      state = r.state || r.context || '';
    }
    const pass =
      expected.split(';').every((re) => new RegExp(re, 'i').test(r.answer)) &&
      !(avoid && new RegExp(avoid, 'i').test(r.answer)) &&
      !/Portfolio excerpts|\[\d+\]/i.test(r.answer) &&
      calls <= 1 &&
      (!['social', 'duration', 'employment'].includes(group) || calls === 0);
    results.push({
      group,
      input,
      expected,
      avoid,
      mode,
      actual: r.answer,
      pass,
      calls,
      ids: r.rows.map((r) => r.id),
    });
    if (!pass && mode === '503') console.log(input, r.answer.slice(0, 89), calls);
  }
}
if (process.argv[2]) fs.writeFileSync(process.argv[2], JSON.stringify(results));
console.log(results.filter((x) => x.pass).length, '/', results.length);
if (results.some((r) => !r.pass)) process.exitCode = 1;

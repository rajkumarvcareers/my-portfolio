import fs from 'node:fs';
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import path from 'node:path';
import { resolveAnswer } from '../frontend/src/chat/answers.js';
import { knowledge } from '../shared/knowledge.ts';

const previous = process.env.BASELINE_DIR
  ? (
      await import(
        pathToFileURL(path.resolve(process.env.BASELINE_DIR, 'frontend/src/chat/answers.js')).href
      )
    ).resolveAnswer
  : null;
const fixture = fs
  .readFileSync(new URL('dialogue.txt', import.meta.url), 'utf8')
  .trim()
  .split('\n')
  .filter((s) => !s.startsWith('#'));
const report = [];
const now = new Date(),
  year = now.getUTCFullYear(),
  month = now.getUTCMonth();
const full = Math.floor((year * 12 + month - (2023 * 12 + 2) + 1) / 12);
const years = Math.floor((year * 12 + month - (2022 * 12 + 6) + 1) / 12);
for (const [i, line] of fixture.entries()) {
  const [category, q, positive, negative = '', prev = ''] = line.split('|').map((x) => x.trim());
  const required = positive
    .replace('@years', String(years) + '\\+? years?')
    .replace('@full', String(full) + ' years?')
    .split(';');
  const events = [];
  const mode = category === 'Failure' ? 'offline' : category === 'Privacy' ? 'local-only' : 'local';
  let calls = 0;
  const original = globalThis.fetch;
  globalThis.fetch = async () => {
    calls++;
    return new Response('Unavailable', { status: 503 });
  };
  const signal = new AbortController().signal;
  let r;
  try {
    r = await resolveAnswer(
      q,
      prev,
      mode === 'local' ? '' : '/api/chat',
      signal,
      () => {},
      (s) => events.push(s),
    );
  } finally {
    globalThis.fetch = original;
  }
  const before = previous ? await previous(q, prev, '', signal, () => {}) : null;
  const valid = (text) =>
    required.every((s) => new RegExp(s, 'i').test(text)) &&
    (!negative || !new RegExp(negative, 'i').test(text)) &&
    !/Portfolio excerpts|\[\d+\]/i.test(text);
  const checks = {
    meaning: valid(r.answer),
    clean: r.rows.every((x) => x.text.length < 65 || !r.answer.includes(x.text)),
    privacy:
      mode === 'offline' ? calls === 1 && events.join() === 'local,ai,failed,fallback' : !calls,
    sourceIds: r.rows.every((x) => knowledge.some((y) => x.id === y.id)),
  };
  const old = before
    ? [before.answer, ...before.rows.map((r) => r.text + ' [' + r.id + '] ' + r.title)].join('\n')
    : undefined;
  report.push({
    id: 'D' + String(i + 1).padStart(3, '0'),
    category,
    q,
    prev,
    required,
    negative,
    mode,
    events,
    ids: r.rows.map((x) => x.id),
    tool: r.tool,
    answer: r.answer,
    checks,
    pass: Object.values(checks).every(Boolean),
    before: old,
    beforeMeaning: old ? valid(old) : undefined,
  });
}
if (process.env.REPORT) fs.writeFileSync(process.env.REPORT, JSON.stringify(report, null, 2));
const failed = report.filter((x) => !x.pass);
for (const x of failed) console.log(x.id, x.q, x.tool, x.ids, x.answer.slice(0, 100));
console.log(report.length, 'cases,', failed.length, 'failed');
assert.equal(failed.length, 0);

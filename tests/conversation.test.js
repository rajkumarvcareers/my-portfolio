import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveAnswer } from '../frontend/src/chat/answers.js';
import { knowledge } from '../shared/knowledge.ts';
import { experience, tenureAnswer } from '../shared/tenure.ts';
import { correct } from '../shared/employment.ts';

const jobs = knowledge.filter((r) => r.tags.startsWith('career'));
const date = new Date('2026-12-31T00:00Z');
test('calendar at December 2026 and future dates', () => {
  const t = experience(jobs, date);
  assert.deepEqual([t.full, t.intern, t.total], [46, 8, 54]);
  assert.match(tenureAnswer(jobs, 'years', date), /4\+ years.*July 2022/);
  assert.match(tenureAnswer(jobs, 'years', new Date('2027-12-31')), /5\+/);
});
test('overlap, gap and future dates', () => {
  const rows = [
    'Jan 2025 — Apr 2025',
    'Mar 2025 — Jun 2025',
    'Oct 2025 — Nov 2025',
    'Jan 2027 — Present',
  ].map((period) => ({ text: 'Developer · ' + period }));
  assert.equal(experience(rows, date).total, 8);
});
test('uncertain correction does not silently choose an answer', () => {
  assert(correct('agentx').uncertain);
  assert.equal(correct('was').text, 'was');
});
function request(
  q,
  prev = '',
  onText = () => {},
  signal = new AbortController().signal,
  progress = () => {},
) {
  return resolveAnswer(q, prev, '/api/chat', signal, onText, progress);
}
function reply(text, ids = [1]) {
  const events = [
    { ids },
    { delta: text.slice(0, 10) },
    { delta: text.slice(10) },
    { done: true, model: 'fixture', ranking: 'Metadata', ms: 1 },
  ];
  return new Response(events.map((v) => JSON.stringify(v)).join('\n'));
}
test('No delta is presented until complete and cited', async (t) => {
  let stream;
  const encoder = new TextEncoder();
  t.mock.method(
    globalThis,
    'fetch',
    async () =>
      new Response(
        new ReadableStream({
          start(c) {
            stream = c;
          },
        }),
      ),
  );
  const shown = [];
  const result = request('Tell me about Raj', '', (s) => shown.push(s));
  stream.enqueue(encoder.encode('{"ids":[1]}\n{"delta":"Raj builds Python services"}\n'));
  await new Promise((r) => setImmediate(r));
  assert.deepEqual(shown, []);
  stream.enqueue(encoder.encode('{"delta":" [1]."}\n{"done":true,"model":"fixture"}\n'));
  stream.close();
  assert.equal((await result).answer, 'Raj builds Python services.');
  assert.deepEqual(shown, ['Raj builds Python services.']);
});
for (const [tag, text, ids] of [
  ['raw', knowledge[0].text + ' [1]', [1]],
  ['prefix', knowledge[0].text.split(' ').slice(0, 17).join(' ') + ' [1]', [1]],
  ['invented number', 'Increased sales by 30% [1]', [1]],
  ['invalid id', 'Raj [444]', [1]],
  ['missing citation', 'Raj', [1]],
  ['wrong company', 'Wipro [8]', [8]],
  ['unknown row', 'test [1]', [1, 900]],
]) {
  test('reject ' + tag, async (t) => {
    t.mock.method(globalThis, 'fetch', async () => reply(text, ids));
    const shown = [];
    const r = await request(
      tag === 'wrong company' ? 'Current duties' : 'Tell me about Raj',
      '',
      (x) => shown.push(x),
    );
    assert(!r.metrics && r.attempted);
    assert.equal(shown.length, 0);
    assert.match(r.answer, /Python/);
  });
}
test('abort does not retry or present fallback', async (t) => {
  const ctl = new AbortController();
  t.mock.method(globalThis, 'fetch', async () => {
    ctl.abort();
    throw Error();
  });
  await assert.rejects(
    request('Explain his current role', '', () => {}, ctl.signal),
    { name: 'AbortError' },
  );
});
test('project context is canonical and changes on a new topic', async (t) => {
  const payloads = [];
  t.mock.method(globalThis, 'fetch', async (_, init) => {
    payloads.push(JSON.parse(init.body));
    return new Response('', { status: 503 });
  });
  let ctx = '';
  for (const q of [
    'Explain the ticket project',
    'Explain his project in simple language',
    'Can you explain that in more technical detail?',
    'Switch to the reporting assistant',
    'Explain that technically',
  ]) {
    const r = await request(q, ctx);
    ctx = r.context;
    assert(
      r.rows.every(
        (x) => x.section === (payloads.length < 4 ? 'ticket-agent' : 'conversational-search'),
      ),
    );
  }
  assert.deepEqual(
    payloads.map((x) => x.prev),
    ['', 'ticket agent', 'ticket agent', '', 'conversational search'],
  );
});

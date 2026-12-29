// Explicit opt-in. Uses the configured server and consumes one request from the chat budget.
import assert from 'node:assert/strict';
const [, , endpoint, origin] = process.argv;
if (!endpoint || !origin) throw Error('Supply the chat endpoint and the frontend origin');
const response = await fetch(endpoint, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', Origin: new URL(origin).origin },
  body: JSON.stringify({ q: 'Tell me about Raj' }),
  redirect: 'error',
  signal: AbortSignal.timeout(30000),
});
assert.equal(response.status, 200);
const [sources, answer, metrics] = (await response.text()).trim().split('\n').map(JSON.parse);
assert.ok(sources.ids.includes(1) && answer.delta.includes('[1]') && metrics.done);
console.log({ model: metrics.model, tokens: metrics.tokens, ms: metrics.ms });

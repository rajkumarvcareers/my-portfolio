// Run against an isolated, keyless FastAPI server only.
import { chromium } from 'playwright';
import fs from 'node:fs';
import assert from 'node:assert/strict';
const url = 'http://127.0.0.1:18988/';
const cases = JSON.parse(fs.readFileSync(process.argv[2]));
const b = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || undefined,
  args: ['--enable-unsafe-swiftshader'],
});
try {
  const p = await b.newPage({ viewport: { width: 390, height: 850 }, reducedMotion: 'reduce' });
  p.setDefaultTimeout(9000);
  const errors = [],
    requests = [];
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('response', (r) => {
    if (r.url().endsWith('/chat')) requests.push(r.status());
  });
  await p.goto(url);
  const el = (s) => p.locator(s);
  await el('#raj-launcher summary').click();
  const ask = async (q) => {
    await el('textarea').fill(q);
    await el('#send').dispatchEvent('click');
    await el('#log article:last-child .again').waitFor({ state: 'attached' });
    return el('article:last-child .answer').innerText();
  };
  for (let [i, c] of cases.entries()) {
    if (i === Math.floor(cases.length / 2)) await p.setViewportSize({ width: 1440, height: 925 });
    await el('#erase').dispatchEvent('click');
    if (c.prev) await ask(c.prev);
    const count = requests.length;
    const answer = await ask(c.q);
    const status = await el('#state').innerText(),
      privacy = await el('#privacy').innerText();
    const sources = await el('#log article:last-child .sources a').evaluateAll((links) =>
      links.map((a) => a.getAttribute('href')),
    );
    const collapsed = (await el('#log details[open]').count()) === 0;
    const response = requests.length > count ? requests.at(-1) : null;
    const layout = await el('aside').evaluate(
      (x) =>
        x.scrollWidth <= x.clientWidth + 1 && x.getBoundingClientRect().right <= innerWidth + 1,
    );
    const ok =
      answer.trim() === c.answer.trim() &&
      collapsed &&
      layout &&
      (!c.ids.length || sources.length > 0) &&
      (response
        ? status.includes('AI unavailable') && privacy.includes('API failed')
        : status.includes('Local') && privacy.includes('No AI request'));
    c.browser = {
      answer,
      status,
      privacy,
      response,
      sources,
      collapsed,
      layout,
      ok,
      width: p.viewportSize().width,
    };
    if (!ok) console.log(c.id, answer.slice(0, 60), response, status, layout);
  }
  await el('#erase').click();
  await ask('Explain the ticket agent');
  await ask('Explain his project in simple language.');
  assert.match(await ask('Can you explain that in more technical detail?'), /Pydantic/);
  await el('#erase').click();
  assert.match(await ask('Explain his project in simple language.'), /Which project/);
  for (let i = 0; i < 12; i++) await ask('Hello');
  assert.equal(await el('#log article').count(), 10);
  await p.route('**/api/chat', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/x-ndjson',
      body: '{"ids":[1]}\n{"delta":"Raj builds Python services [1]."}\n{"done":true,"model":"fixture","ranking":"Metadata","ms":1}\n',
    }),
  );
  assert.equal(await ask('Tell me about Raj'), 'Raj builds Python services.');
  assert.match(await el('#privacy').innerText(), /Answered by OpenAI/);
  await ask('His email?');
  assert.match(await el('#privacy').innerText(), /No AI request/);
  await p.route('**/api/chat', (route) => route.abort(), { times: 1 });
  await ask('Tell me about Raj');
  assert.match(await el('#state').innerText(), /AI unavailable/);
  let release;
  const pending = new Promise((r) => (release = r));
  await p.route('**/api/chat', async (route) => {
    await pending;
    await route.abort().catch(() => {});
  });
  await el('textarea').fill('Explain his role');
  await el('#send').click();
  assert.match(await el('#state').innerText(), /AI processing/);
  await el('#send').click();
  await el('article:last-child .answer').getByText('Stopped.').waitFor();
  assert.match(await el('#state').innerText(), /cancelled/);
  release();
  assert.deepEqual(errors, []);
  fs.writeFileSync(process.argv[3], JSON.stringify(cases, null, 2));
  console.log(
    'Browser matched',
    cases.filter((x) => x.browser.ok).length,
    'of',
    cases.length,
    'plus session, clear, bounded memory, success → local, failure and abort',
  );
  assert(cases.every((x) => x.browser.ok));
} finally {
  await b.close();
}

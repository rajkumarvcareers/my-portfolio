import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { startServer } from '../scripts/server.js';
import cases from './queries.json' with { type: 'json' };
const { server, base } = await startServer();
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || undefined,
  args: ['--enable-unsafe-swiftshader'],
});
try {
  const page = await browser.newPage({ reducedMotion: 'reduce' });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (e) => {
    if (e.type() === 'error') errors.push(e.text());
  });
  page.setDefaultTimeout(15000);
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: async (t) => (window.copied = t) },
    });
    Object.defineProperty(window, 'speechSynthesis', {
      value: { speak: (u) => (window.spoken = u.text), cancel: () => {} },
    });
    window.SpeechSynthesisUtterance = class {
      constructor(t) {
        this.text = t;
      }
    };
  });
  let calls = 0;
  await page.route('**/api/chat', (route) => {
    calls++;
    const ok = route.request().postDataJSON().q === 'Tell me about Raj';
    return route.fulfill({
      contentType: 'application/x-ndjson',
      body: ok
        ? [
            { ids: [1, 1] },
            { delta: 'Raj builds Python services [1].' },
            { done: true, model: 'fixture', ranking: 'Metadata', ms: 4 },
          ]
            .map((x) => JSON.stringify(x))
            .join('\n')
        : '{}',
    });
  });
  const at = (s) => page.locator(s);
  await page.goto(base);
  for (const width of [320, 360, 390, 430, 768, 820, 951, 1024, 1150, 1280, 1440]) {
    await page.setViewportSize({ width, height: 850 });
    await page.evaluate(
      () =>
        new Promise((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
        ),
    );
    assert(
      await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      String(width),
    );
    if (await at('.menu-button').isVisible()) await at('.menu-button').click();
    assert(await at('nav .lab-link').isVisible());
    assert(
      await at('nav .lab-link').evaluate((el) => el.getBoundingClientRect().right <= innerWidth),
      String(width),
    );
    if (await at('.menu-button').isVisible()) await at('.menu-button').click();
  }
  console.log('11 navigation widths passed');
  await page.setViewportSize({ width: 390, height: 840 });
  await at('.menu-button').click();
  await at('nav .lab-link').click();
  await at('#step').waitFor();
  for (let n = 1; n <= 8; n++) {
    await at('#step').click();
    assert.match(await at('#counter').innerText(), new RegExp('^' + n + ' / 8'));
    if (n === 7) assert.match(await at('#stageType').innerText(), /SIMULATED/);
  }
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await at('header a.brand').click();
  await at('.lab-cta').click();
  await at('#step').waitFor();
  await page.goto(base);
  await at('#raj-launcher summary').click();
  const ask = async (q) => {
    await at('textarea').fill(q);
    await at('#send').click();
    await at('#log article:last-child .again').waitFor();
    assert.equal(await at('#log details[open]').count(), 0);
    return at('#log article:last-child .answer').innerText();
  };
  const answer = await ask('Tell me about Raj');
  assert.equal(answer, 'Raj builds Python services.');
  await at('.actions button').filter({ hasText: 'Copy' }).click();
  await at('.actions button').filter({ hasText: 'Listen' }).click();
  assert.deepEqual(await page.evaluate(() => [window.copied, window.spoken]), [answer, answer]);
  assert.equal(await at('.sources a').count(), 1);
  await at('.sources summary').click();
  assert(await at('.sources a').isVisible());
  await at('#erase').click();
  for (const [i, [q]] of cases.slice(0, 10).entries()) {
    const s = await ask(q);
    assert.match(s, i === 7 ? /Wipro/ : /HCL/);
    assert.doesNotMatch(s, /Portfolio excerpts|\[\d+\]|payroll/i);
    if ([5, 9].includes(i)) assert.match(s, /Knowledge Discovery.*Ticket Resolution/);
    assert.match(await at('#state').innerText(), /Local search/);
  }
  const before = calls;
  const phone = await ask('Mobile number?');
  assert.match(phone, /79898/);
  assert.doesNotMatch(phone, /@|linkedin/i);
  assert.match(await ask('Download resume'), /download/i);
  assert.equal(calls, before);
  await ask('Explain RAG chunking');
  assert.match(await at('article:last-child .actions a').first().getAttribute('href'), /stage=1/);
  assert.deepEqual(errors, []);
  console.log(
    'Audit UI passed: disclosures, copy, listen, local and generated paths, mobile lab, return, CTA, 10 prompts, deep link',
  );
} finally {
  await browser.close();
  server.close();
}

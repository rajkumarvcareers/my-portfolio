import { chromium } from 'playwright';
import { readFile } from 'node:fs/promises';
import { startServer } from '../scripts/server.js';
import assert from 'node:assert/strict';
const { server, base } = await startServer();
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || undefined,
  args: ['--enable-unsafe-swiftshader'],
});
try {
  for (const width of [1440, 820, 390]) {
    const page = await browser.newPage({
      deviceScaleFactor: 0.5,
      viewport: { width, height: 900 },
      reducedMotion: 'reduce',
    });
    page.setDefaultTimeout(60000);
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    // Run interactions against the software fallback on phones.
    if (width === 390)
      await page.addInitScript(() => {
        const original = HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext = function (type, ...args) {
          return type === 'webgl' ? null : original.call(this, type, ...args);
        };
      });
    let calls = 0;
    await page.route('**/api/chat', async (route) => {
      calls++;
      if (calls === 1) return route.fulfill({ status: 503 });
      const body = [
        { ids: [1] },
        { delta: 'Python <script>no()</script> [1]' },
        { done: true, model: 'test', ranking: 'local', tokens: 10, ms: 4 },
      ]
        .map((event) => JSON.stringify(event) + '\n')
        .join('');
      await route.fulfill({ contentType: 'application/x-ndjson', body });
    });
    await page.goto(base);
    const at = (selector) => page.locator(selector);
    await at('#phase.ready').waitFor({ state: 'attached' });
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    if (await at('.menu-button').isVisible()) await at('.menu-button').click();
    await at('#main-nav a[href="#projects"]').click();
    assert(page.url().endsWith('#projects'));
    await at('.theme').click();
    assert.equal(await at('html').getAttribute('data-theme'), 'light');
    await at('#modes button').nth(1).click();
    assert.equal(await at('#map circle').count(), 840);
    await at('#map button').nth(1).click();
    assert.match(await at('#inspector').innerText(), /FastAPI/);
    await at('#modes button').last().click();
    assert(await at('.skill-grid').isVisible());
    await at('.project-info').first().click();
    assert(
      await at('.project-details')
        .first()
        .evaluate((node) => node.open),
    );
    assert.match(
      await at('a[href^="https://mail.google.com"]').first().getAttribute('href'),
      /rajkumarv.careers@gmail.com/,
    );
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      at('a[download]').last().click(),
    ]);
    assert.equal(download.suggestedFilename(), 'Raj_Kumar_V_Resume.pdf');
    assert.deepEqual(
      await readFile(await download.path()),
      await readFile('frontend/public/assets/Raj_Kumar_V_Resume.pdf'),
    );
    await at('#raj-launcher summary').click();
    await at('#suggest button').first().click();
    await at('.again').waitFor();
    assert.match(await at('#state').innerText(), /AI unavailable/);
    await at('.again').click();
    await page.getByText('Regenerate', { exact: true }).waitFor();
    assert.equal(await at('#log script').count(), 0);
    assert.equal(await at('#log a').first().getAttribute('href'), '#about');
    await at('#erase').click();
    await at('textarea').fill('Job match: Python; AWS');
    await at('#send').click();
    await at('.again').waitFor();
    assert.match(await at('#log').innerText(), /Matched skill names/);
    assert.equal(calls, 2);
    await at('#close').click();
    await page.goto(base + '/lab/?stage=2');
    assert.equal(await at('#counter').innerText(), '3 / 8 stages');
    assert.equal(await at('.node-label').count(), 8);
    const position = () => at('.node-label').first().getAttribute('style');
    await page.waitForFunction(() => document.querySelector('.node-label')?.style.left);
    const initial = await position();
    await at('#top').dispatchEvent('click');
    await page.waitForFunction(
      (value) => document.querySelector('.node-label').getAttribute('style') !== value,
      initial,
    );
    for (const id of ['zoomIn', 'zoomOut', 'iso', 'reset', 'run', 'pause'])
      await at('#' + id).dispatchEvent('click');
    assert.equal(await at('#status').innerText(), 'Paused');
    await at('#reset').dispatchEvent('click');
    for (let i = 0; i < 8; i++) await at('#step').dispatchEvent('click');
    assert.equal(await at('#status').innerText(), 'Complete');
    assert.match(await at('#answer').innerText(), /DOC-/);
    assert.deepEqual(errors, []);
    console.log('Browser passed', width);
    await page.close();
  }
} finally {
  await browser.close();
  server.close();
}

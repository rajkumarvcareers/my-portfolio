import { chromium } from 'playwright';
import { mkdir, readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { startServer } from '../scripts/server.js';
const { server, base } = await startServer();
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || undefined,
  args: ['--enable-unsafe-swiftshader'],
});
const differences = [];
try {
  await mkdir('test-results', { recursive: true });
  for (const [width, height] of [
    [1440, 900],
    [820, 1080],
    [390, 844],
  ]) {
    const page = await browser.newPage({ viewport: { width, height }, reducedMotion: 'reduce' });
    // Fix the animation clock so camera motion does not obscure layout differences.
    await page.addInitScript(() => {
      const frame = requestAnimationFrame;
      const rendered = new WeakSet();
      window.requestAnimationFrame = (cb) => {
        if (rendered.has(cb)) return 0;
        rendered.add(cb);
        return frame(() => cb(1000));
      };
    });
    async function capture(view, fullPage = false) {
      const name = width + '-' + view + '.png';
      await page.waitForTimeout(650);
      const actual = await page.screenshot({
        path: 'test-results/' + name,
        animations: 'disabled',
        fullPage,
        timeout: 150000,
      });
      console.log('Captured', name);
      if (!actual.equals(await readFile('docs/reference/' + name))) differences.push(name);
    }
    await page.goto(base);
    await page.locator('#phase.ready').waitFor({ state: 'attached' });
    await capture('page', true);
    await page.locator('#raj-launcher summary').click();
    await page.locator('textarea').waitFor();
    await capture('chat');
    await page.goto(base + '/lab/');
    await page.locator('.node-label').first().waitFor({ state: 'attached' });
    await capture('lab', true);
    await page.close();
  }
  assert.deepEqual(
    differences,
    [],
    'Check test-results against docs/reference. Fonts and GPU drivers affect pixels.',
  );
} finally {
  await browser.close();
  server.close();
}

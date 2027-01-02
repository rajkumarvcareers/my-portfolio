import { chromium } from 'playwright';
import { startServer } from '../scripts/server.js';
import { readFile, readdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
const name = 'Raj_Kumar_V_Resume.pdf';
const bytes = await readFile('frontend/public/assets/' + name);
const version = createHash('sha256').update(bytes).digest('hex').slice(0, 12);
assert.deepEqual(
  (await readdir('dist', { recursive: true })).filter((f) => /\.pdf$/i.test(f)),
  ['assets/' + name],
);
assert.equal(bytes.subarray(0, 5).toString(), '%PDF-');
console.log('R01 single PDF asset', version);
const { base, server } = await startServer();
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || undefined,
  args: ['--enable-unsafe-swiftshader'],
});
try {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 900 },
    reducedMotion: 'reduce',
  });
  page.setDefaultTimeout(18000);
  let calls = 0;
  await page.route('**/api/chat', (route) => {
    calls++;
    return route.fulfill({ status: 503 });
  });
  await page.goto(process.argv[2] || base);
  const download = async (selector, label) => {
    const target = page.locator(selector);
    if (!process.argv[2])
      assert((await target.getAttribute('href')).endsWith(name + '?v=' + version));
    const [d] = await Promise.all([page.waitForEvent('download'), target.click()]);
    assert.equal(d.suggestedFilename(), name);
    assert((await readFile(await d.path())).equals(bytes));
    console.log(label, 'matched PDF bytes');
  };
  await download('.nav-actions a[download]', 'R02 nav');
  await download('#home a[download]', 'R03 hero');
  await download('#contact a[download]', 'R04 contact');
  await page.locator('#raj-launcher summary').click();
  const ask = async (q) => {
    const n = await page.locator('#log article').count();
    await page.getByRole('textbox', { name: 'Ask about Raj' }).fill(q);
    await page.locator('#send').click();
    await page.locator('#log article').nth(n).locator('.actions').waitFor({ state: 'attached' });
    return page.locator('#log .answer').last().innerText();
  };
  const answer = await ask(
    'Experience, current location, payroll employer, notice period and education',
  );
  for (const token of ['July 2022', 'Bengaluru', 'Global Edge', '1 month', 'VNR VJIET'])
    assert(answer.includes(token), token);
  assert.equal(await page.locator('#log details[open]').count(), 0);
  assert.equal(await page.locator('#log details').count(), 2);
  await ask('Download resume');
  await download('#log a[download]', 'R05 chatbot');
  assert.equal(calls, 0);
  assert.match(await page.locator('.education-card').innerText(), /VNR VJIET.*2018–2022/);
  console.log('R06 visible education, multi-intent, privacy and disclosures passed');
} finally {
  await browser.close();
  server.close();
}

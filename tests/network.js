import { chromium } from 'playwright';
import { startServer } from '../scripts/server.js';
import assert from 'node:assert/strict';
const { base, server } = await startServer();
const b = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || undefined,
  args: ['--enable-unsafe-swiftshader'],
});
try {
  for (let width of [390, 1440, 320, 820, 768, 1024, 360]) {
    const p = await b.newPage({
      viewport: { width, height: width === 320 ? 568 : 850 },
      reducedMotion: 'reduce',
      hasTouch: width < 600,
    });
    const errors = [],
      requests = [];
    p.on('pageerror', (e) => errors.push(e.message));
    p.on('request', (r) => {
      if (r.url().endsWith('/chat')) requests.push(r.url());
    });
    if (width !== 1440)
      await p.addInitScript(() => {
        const get = HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext = function (k, ...args) {
          return k === 'webgl' ? null : get.call(this, k, ...args);
        };
      });
    p.setDefaultTimeout(20000);
    await p.goto(base);
    const el = (s) => p.locator(s),
      orb = el('.skill-orb');
    await orb.first().waitFor();
    assert.equal(await orb.count(), 8);
    const check = async () => {
      const collisions = await orb.evaluateAll((nodes) => {
        const rects = nodes.map((n) => n.getBoundingClientRect()),
          problems = [];
        for (const [i, r] of rects.entries()) {
          if (r.x < 0 || r.right > innerWidth) problems.push(nodes[i].innerText + ' clipped');
          for (let j = 0; j < i; j++) {
            const s = rects[j];
            if (
              Math.min(s.right, r.right) - Math.max(s.x, r.x) > 1 &&
              Math.min(s.bottom, r.bottom) - Math.max(s.y, r.y) > 1
            )
              problems.push([nodes[i].innerText, nodes[j].innerText]);
          }
        }
        return problems;
      });
      if (collisions.length) errors.push([width, ...collisions]);
    };
    await check();
    if (width === 1440) {
      await orb.first().hover();
      assert(await el('.skill-tip').isVisible());
      assert((await el('.skill-surface g.hot').count()) > 0);
      await p.mouse.move(0, 0);
      assert(await el('.skill-tip').isHidden());
    }
    if (width === 390) await orb.first().tap();
    else {
      await orb.first().focus();
      await p.keyboard.press('Enter');
    }
    assert.equal(await el('.skill-sheet h2').evaluate((n) => n.lastChild.textContent), 'Python');
    await p.keyboard.press('Escape');
    assert(await orb.first().evaluate((n) => document.activeElement === n));
    const stages = new Set();
    let tested = 0;
    const bulk = await p.evaluate(() => {
      const issues = [],
        links = new Set();
      let total = 0;
      const orbs = () => Array.from(document.querySelectorAll('.skill-orb'));
      for (let i = 0; i < 8; i++) {
        orbs()[i].click();
        const current = orbs(),
          boxes = current.map((x) => x.getBoundingClientRect());
        for (const [j, node] of current.entries()) {
          const r = boxes[j];
          if (r.x < 0 || r.right > innerWidth) issues.push(node.innerText + ' clipped');
          for (let k = 0; k < j; k++) {
            const s = boxes[k];
            if (
              Math.min(s.right, r.right) - Math.max(s.x, r.x) > 1 &&
              Math.min(s.bottom, r.bottom) - Math.max(s.y, r.y) > 1
            )
              issues.push([node.innerText, current[k].innerText]);
          }
          node.click();
          if (
            document.querySelector('.skill-sheet h2').lastChild.textContent !==
              node.getAttribute('aria-label') ||
            document.querySelector('.skill-sheet p').innerText.length < 30
          )
            issues.push('Missing panel for ' + node.innerText);
          const link = document.querySelector('.skill-lab');
          if (link) links.add(link.getAttribute('href'));
          total++;
        }
        document.querySelector('.skill-back').click();
      }
      return { issues, links: [...links], total };
    });
    errors.push(...bulk.issues);
    tested = bulk.total;
    for (const href of bulk.links) stages.add(href);
    assert.equal(tested, 58);
    assert.equal(stages.size, 8);
    if ([390, 1440].includes(width)) {
      await el('.theme').click();
      await orb.first().click();
      await el('.case-link').first().click();
      assert(
        await el('#knowledge-discovery details')
          .first()
          .evaluate((n) => n.open),
      );
      await el('.skill-resume').click();
      await el('.skill-job').click();
      assert(
        await el('.timeline-item')
          .first()
          .evaluate((n) => document.activeElement === n),
      );
      await el('.skill-resume').click();
      await el('.skill-ask').click();
      assert.match(await el('textarea').inputValue(), /Python/);
      assert.equal(await el('#log article').count(), 0);
      await el('#close').click();
      await orb.nth(3).click();
      await el('.skill-orb[aria-label="Embeddings"]').click();
      await el('.skill-sheet .skill-lab').click();
      await p.getByText('3 / 8 stages', { exact: true }).waitFor();
    }
    console.log(width, tested, stages.size, JSON.stringify(errors), requests.length);
    assert.deepEqual(requests, []);
    await p.close();
    if (errors.length) process.exitCode = 1;
  }
} finally {
  await b.close();
  server.close();
}

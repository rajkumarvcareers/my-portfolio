import { chromium } from 'playwright';
import { startServer } from '../scripts/server.js';
import fs from 'node:fs';
const { server, base } = await startServer();
const b = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || undefined,
  args: ['--enable-unsafe-swiftshader'],
});
const results = [];
try {
  for (const width of [390, 1440]) {
    const page = await b.newPage({ viewport: { width, height: 900 }, reducedMotion: 'reduce' });
    page.setDefaultTimeout(7000);
    let calls = 0,
      reply,
      question;
    await page.route('**/api/chat', (route) => {
      calls++;
      return route.fulfill(reply);
    });
    const query = async (q) => {
      question = q;
      const n = await page.locator('#log article').count();
      await page.locator('textarea').fill(q);
      await page.locator('#send').click();
      await page.locator('#log article').nth(n).locator('.actions').waitFor({ state: 'attached' });
      return page.locator('article:last-child .answer').innerText();
    };
    const check = async (group, expected, pass, actual) => {
      const layout = await page
        .locator('aside')
        .evaluate(
          (e) =>
            e.scrollWidth <= e.clientWidth + 1 && e.getBoundingClientRect().right <= innerWidth + 1,
        );
      results.push({
        group,
        input: question,
        expected,
        actual,
        pass: pass && layout,
        width,
        calls,
        layout,
      });
    };
    const el = (s) => page.locator(s);
    const notice = () => el('#privacy').innerText();
    const restart = async () => {
      await page.goto(base);
      await el('#raj-launcher summary').click();
      calls = 0;
    };
    for (const [code, delay, phrase] of [
      ['visitor_minute', 45, /temporary AI/],
      ['visitor_day', 3600, /today/],
      ['global_minute', 25, /busy/],
      ['global_day', 7200, /daily/],
      ['provider_rate', 10, /provider/],
      ['provider_quota', null, /currently unavailable/],
      ['gateway', 40, /gateway/],
      ['unknown', null, /temporarily limited/],
    ]) {
      await restart();
      reply = {
        status: 429,
        headers: {
          ...(delay ? { 'Retry-After': String(delay) } : {}),
          ...(code === 'gateway' ? { 'x-amzn-errortype': 'TooManyRequestsException' } : {}),
        },
        json: ['gateway', 'unknown'].includes(code)
          ? { message: 'Too Many Requests' }
          : { error: { code, retry_after: delay } },
      };
      const a = await query('Explain his AWS experience');
      const msg = await notice();
      await check(
        'rate',
        code + ' ' + (delay || 'no countdown'),
        calls === 1 &&
          /Lambda/.test(a) &&
          phrase.test(msg) &&
          (delay ? /Retry in \d+s/.test(msg) : !msg.includes('Retry')) &&
          !/OpenAI/.test(await el('#state').innerText()),
        msg + ' ' + a,
      );
      if (code === 'visitor_minute') {
        const x = await query('Explain the ticket project');
        await check(
          'rate',
          'cooldown skips API, ticket answer',
          calls === 1 && /ticket/i.test(x),
          x,
        );
        const y = await query('Can you explain that in more technical detail?');
        await check(
          'rate',
          'project survives cooldown',
          calls === 1 && /LangGraph/.test(y) && !y.includes('Wipro'),
          y,
        );
      }
    }
    await restart();
    const hi = await query('Hello');
    await check(
      'ui',
      'greeting without disclosures or requests',
      calls === 0 && !(await el('#log article details').count()) && /Hi/.test(hi),
      hi,
    );
    const total = await query('What is his total experience?');
    await check(
      'ui',
      'local date computation, closed references and metrics',
      calls === 0 &&
        /July 2022/.test(total) &&
        (await el('#log article:last-child details').count()) === 2 &&
        !(await el('#log article details[open]').count()),
      total,
    );
    const pay = await query('Which company pays his salary?');
    await check(
      'ui',
      'verified payroll only, no remote call',
      calls === 0 && pay.includes('Global Edge') && !pay.includes('RAG'),
      pay,
    );
    await el('#erase').click();
    const reset = await query('What was his role there?');
    await check(
      'ui',
      'clear loses employer and prompts for clarification',
      /which employer/i.test(reset) && calls === 0,
      reset,
    );
    reply = {
      status: 200,
      contentType: 'application/x-ndjson',
      body: [
        { ids: [1] },
        { delta: 'Raj develops Python services in Bengaluru [1].' },
        { done: true, model: 'fixture', ranking: 'Metadata', ms: 2 },
      ]
        .map((x) => JSON.stringify(x))
        .join('\n'),
    };
    const intro = await query('Introduce him briefly');
    await check(
      'ui',
      'mock AI, hidden citations, generated status',
      /Python/.test(intro) &&
        !intro.includes('[1]') &&
        /Answered by OpenAI/.test(await notice()) &&
        !(await el('#log article details[open]').count()),
      intro + ' ' + (await notice()),
    );
    await page.close();
  }
} finally {
  await b.close();
  server.close();
}
if (process.argv[2]) fs.writeFileSync(process.argv[2], JSON.stringify(results));
console.log('UI and cooldown', results.filter((r) => r.pass).length, '/', results.length);
if (results.some((r) => !r.pass)) {
  console.log(
    results
      .filter((r) => !r.pass)
      .map((r) => [r.expected, r.actual.slice(0, 40), r.calls, r.layout]),
  );
  process.exitCode = 1;
}

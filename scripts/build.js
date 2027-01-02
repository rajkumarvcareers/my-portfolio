import { createHash } from 'node:crypto';
import { build } from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync, rmSync, cpSync } from 'node:fs';
import { knowledge } from '../shared/knowledge.ts';
import profile from '../knowledge_base/employment.json' with { type: 'json' };
const resume = 'assets/Raj_Kumar_V_Resume.pdf';
const resumeVersion = createHash('sha256')
  .update(readFileSync('frontend/public/' + resume))
  .digest('hex')
  .slice(0, 12);
const current = profile.roles.find((role) => role.period === 'current');
const notice = knowledge
  .find((d) => d.id === current.role)
  .text.match(new RegExp(profile.routing.noticeField))[1];
const { college, start, graduation, evidence, subject, degree } = profile.education;
const studyYears = start + '–' + graduation;
const education = knowledge.find((d) => d.id === evidence);
if (
  ![college, studyYears, subject, degree].every((v) => education.text.includes(v)) ||
  notice !== current.availability.official
)
  throw Error('Profile facts and cited records disagree');
const read = (file) => readFileSync('frontend/' + file, 'utf8').trim();
const site = new URL(process.env.SITE_URL || 'https://rajkumarv.in');
const api = process.env.CHAT_API_URL || '/api/chat';
if (site.protocol !== 'https:' || site.username || site.password || site.search || site.hash)
  throw Error('Invalid public site');
if (
  api !== '/api/chat' &&
  (new URL(api).protocol !== 'https:' || api !== new URL(api).origin + '/api/chat')
)
  throw Error('Use a secure /api/chat URL');
const base = site.href.replace(/\/$/, '');
const cards = JSON.parse(read('content/skills.json'))
  .map(
    ({ symbol, title, items }, i) =>
      `<article class="skill-card ${i < 3 ? 'skill-primary' : ''}"><div class="skill-heading"><span class="skill-symbol">${symbol}</span><h3>${title}</h3></div><div class="chips">${items.map((item) => '<span>' + item + '</span>').join('')}</div></article>`,
  )
  .join('');
function render(file) {
  return read('pages/' + file)
    .replaceAll('{{site}}', base)
    .replaceAll('{{api}}', api)
    .replace(/{{section:(\w+)}}/g, (_, name) => render(name + '.html'))
    .replace(/{{((?:jobs|projects)-\d+)}}/g, (_, name) => read('content/' + name + '.html'))
    .replaceAll('{{college}}', college)
    .replaceAll('{{studyYears}}', studyYears)
    .replaceAll('{{notice}}', notice)
    .replaceAll('./' + resume + '"', './' + resume + '?v=' + resumeVersion + '"')
    .replace('{{skills}}', cards);
}
const html = render('index.html');
if (html.includes('{{') || knowledge.some((doc) => !html.includes('id="' + doc.section + '"')))
  throw Error('Check section anchors or template slots');
rmSync('dist', { recursive: true, force: true });
cpSync('frontend/public', 'dist', { recursive: true });
mkdirSync('dist/lab');
for (const file of ['index.html', 'robots.txt', 'sitemap.xml'])
  writeFileSync('dist/' + file, render(file));
writeFileSync('dist/lab/index.html', render('lab.html'));
writeFileSync('dist/.nojekyll', '');
await build({
  entryPoints: { main: 'frontend/src/main.js', lab: 'frontend/src/lab/index.js' },
  outdir: 'dist/assets',
  bundle: true,
  format: 'esm',
  splitting: true,
  target: 'es2022',
  minify: true,
  loader: { '.glsl': 'text', '.html': 'text', '.css': 'text' },
});
for (const [name, files] of Object.entries({
  main: ['layout', 'theme', 'launcher', 'network'],
  lab: ['lab'],
})) {
  writeFileSync(
    'dist/assets/' + name + '.css',
    files.map((f) => read('src/styles/' + f + '.css')).join('\n'),
  );
}

// Keep the entry script that imports the hashed field module in sync with
// the field stylesheet, even when the previous release is still cached.
const revision = createHash('sha256')
  .update(readFileSync('dist/assets/main.js'))
  .update(readFileSync('dist/assets/main.css'))
  .digest('hex')
  .slice(0, 12);
let page = html;
for (const ext of ['css', 'js']) {
  const file = 'assets/main.' + ext;
  const versioned = 'assets/main-' + revision + '.' + ext;
  cpSync('dist/' + file, 'dist/' + versioned);
  page = page.replace('./' + file + '"', './' + versioned + '"');
}
writeFileSync('dist/index.html', page);

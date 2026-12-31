// Feed the JSON from python -m scripts.evaluate on stdin.
import fs from 'node:fs';
import cases from '../tests/queries.json' with { type: 'json' };
import { knowledge } from '../shared/knowledge.ts';
import { search } from '../shared/search.ts';
import { summarize } from '../frontend/src/chat/local.js';
const html = fs.readFileSync('dist/index.html', 'utf8');
const results = JSON.parse(fs.readFileSync(0, 'utf8'));
for (const [i, item] of results.entries()) {
  const [q, labels, prev = ''] = cases[i];
  if (q !== item.question) throw Error('Different test set');
  const { tool } = search(q, prev);
  for (const mode of ['lexical', 'semantic', 'hybrid']) {
    const r = item[mode];
    const rows = r.ids.map((id) => knowledge.find((x) => x.id === id));
    r.valid = rows.filter((x) => x && html.includes('id="' + x.section + '"')).length;
    r.relevant = r.ids.filter((id) => labels.includes(id)).length;
    r.summary = summarize(q, { tool, rows });
  }
}
console.log(JSON.stringify(results, null, 2));

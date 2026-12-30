import { summarize } from './local';
import { knowledge } from '../../../shared/knowledge.ts';
import { search, restricted } from '../../../shared/search.ts';
const requirements = /^(?:job match|job description|jd|compare job requirements)\s*:\s*/i;
export const isComparison = (text) => requirements.test(text);
const skills = [
  ...new Set(knowledge.filter((d) => d.section === 'skills').flatMap((d) => d.text.split(', '))),
].sort((a, b) => b.length - a.length);
function compare(text) {
  const start = performance.now(),
    found = new Set(),
    unmatched = [];
  for (const line of text.replace(requirements, '').split(/[\n;]+/)) {
    let remaining = ' ' + line.toLowerCase().replace(/[^a-z0-9]+/g, ' ') + ' ';
    for (const skill of skills) {
      const term = ' ' + skill.toLowerCase().replace(/[^a-z0-9]+/g, ' ') + ' ';
      if (remaining.includes(term)) {
        found.add(skill);
        remaining = remaining.replaceAll(term, ' ');
      }
    }
    if (remaining.trim()) unmatched.push(remaining.trim());
  }
  const evidence = [...found]
    .slice(0, 12)
    .map((skill) =>
      knowledge.findLast(
        (doc) => doc.section !== 'skills' && doc.text.toLowerCase().includes(skill.toLowerCase()),
      ),
    )
    .filter(Boolean);
  return {
    rows: [...new Set(evidence)].slice(0, 4),
    tool: 'compare_job_description',
    ms: performance.now() - start,
    answer:
      '**Matched skill names**\n' +
      ([...found].join(', ') || 'None found') +
      '\n\n**Remaining terms to verify manually**\n' +
      (unmatched.join(' · ') || 'None') +
      '\n\nThis checks wording only. Experience level and missing terms require human review.',
  };
}
async function generate(endpoint, payload, signal, onText) {
  const response = await fetch(endpoint, {
    method: 'POST',
    credentials: 'omit',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    signal: AbortSignal.any([signal, AbortSignal.timeout(30000)]),
  });
  if (!response.ok || !response.body) throw Error('HTTP ' + response.status);
  let pending = '',
    answer = '',
    rows = [],
    metrics;
  function parse(line) {
    if (!line.trim()) return;
    const event = JSON.parse(line);
    if (event.ids)
      rows = event.ids.map((id) => knowledge.find((row) => row.id === id)).filter(Boolean);
    if (event.delta) {
      answer += event.delta;
      // Wait for the validated, complete event set before displaying any text.
    }
    if (event.done) metrics = event;
  }
  for await (const block of response.body.pipeThrough(new TextDecoderStream())) {
    const lines = (pending + block).split('\n');
    pending = lines.pop();
    lines.forEach(parse);
  }
  parse(pending);
  if (!metrics || !answer || !rows.length) throw Error('Incomplete answer');
  const cited = [...answer.matchAll(/\[(\d+)\]/g)].map((m) => Number(m[1]));
  if (!cited.length || cited.some((id) => !rows.some((r) => r.id === id)))
    throw Error('Invalid evidence');
  answer = answer
    .replace(/\s*\[\d+\]/g, '')
    .replace(/[ \t]+([.,!?])/g, '$1')
    .trim();
  if (
    !answer ||
    /portfolio\s+excerpts/i.test(answer) ||
    rows.some(
      (row) => row.text.length >= 65 && answer.toLowerCase().includes(row.text.toLowerCase()),
    )
  )
    throw Error('Unusable answer');
  onText(answer);
  return {
    rows: rows.filter((r) => cited.includes(r.id)),
    answer,
    metrics,
    retrieved: rows.length,
  };
}
export async function resolveAnswer(q, prev, endpoint, signal, onText) {
  if (isComparison(q)) return compare(q);
  const technical =
    /\b(technical|architecture|rag|embeddings?|implementation|pipeline|deployment|evaluation|vector|llms?)\b/i.test(
      q,
    );
  const local = search(q, prev, technical);
  let reason;
  const remote =
    endpoint &&
    q.length <= 500 &&
    prev.length <= 500 &&
    (local.rows.length ||
      (local.tool === 'search' &&
        !restricted(q) &&
        /raj|his |\bhe\b|project|backend|engineer/i.test(q))) &&
    ![
      'download_resume',
      'show_contact_information',
      'open_repository',
      'scope',
      'clarify',
    ].includes(local.tool);
  if (remote) {
    try {
      const response = await generate(endpoint, { q, prev, technical }, signal, onText);
      const anchor = local.rows.find((r) => r.tags.startsWith('career'));
      return {
        ...local,
        ...response,
        anchor: response.rows.some((r) => r.id === anchor?.id) ? null : anchor,
      };
    } catch (error) {
      signal.throwIfAborted();
      reason = /^HTTP \d+$/.test(error.message) ? error.message : 'No usable response';
    }
  }
  const used = {
    ...local,
    rows: local.rows.slice(
      0,
      ['projects', 'stack', 'duties', 'search_projects', 'get_work_experience'].includes(local.tool)
        ? 3
        : 2,
    ),
  };
  return { ...used, attempted: Boolean(remote), reason, answer: summarize(q, used) };
}

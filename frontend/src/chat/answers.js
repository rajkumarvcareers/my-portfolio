import { knowledge } from '../../../shared/knowledge.ts';
import { search } from '../../../shared/search.ts';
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
  if (!response.ok || !response.body) throw Error('Unavailable');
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
      onText(answer);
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
  return { rows, answer, metrics };
}
export async function resolveAnswer(q, prev, endpoint, signal, onText) {
  if (isComparison(q)) return compare(q);
  const technical =
    /\b(technical|architecture|rag|embeddings?|implementation|pipeline|deployment|evaluation|vector|llms?)\b/i.test(
      q,
    );
  const local = search(q, prev, technical);
  const remote =
    endpoint &&
    q.length <= 500 &&
    prev.length <= 500 &&
    local.rows.length &&
    !['download_resume', 'show_contact_information'].includes(local.tool);
  if (remote) {
    try {
      return { ...local, ...(await generate(endpoint, { q, prev, technical }, signal, onText)) };
    } catch {
      signal.throwIfAborted();
    }
  }
  const heading = !local.rows.length
    ? 'I couldn’t verify that from Raj’s public profile. Try asking about his roles, projects or skills.'
    : /embedding model/i.test(q)
      ? 'The profile names embedding providers but gives no exact model version.'
      : '**Portfolio excerpts**';
  return {
    ...local,
    answer: (remote ? 'AI unavailable · Local search results\n\n' : '') + heading,
  };
}

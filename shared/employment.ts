import data from '../knowledge_base/employment.json' with { type: 'json' };
import { knowledge } from './knowledge.ts';

const normalize = (s: string) =>
  s
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
const vocabulary = new Set([...data.lexicon, ...data.short, ...data.preserve]);
function near(a: string, b: string) {
  if (a.length < b.length) return near(b, a);
  if (a.length > b.length + 1) return false;
  let i = 0;
  while (i < b.length && a[i] === b[i]) i++;
  if (a.length !== b.length) return a.slice(i + 1) === b.slice(i);
  return (
    a.slice(i + 1) === b.slice(i + 1) ||
    (a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2))
  );
}
export function correct(s: string) {
  let uncertain = false;
  const text = s
    .normalize('NFKC')
    .toLowerCase()
    .replace(/\b[a-z]+\b/g, (w) => {
      if (vocabulary.has(w)) return w;
      const choices =
        w.length === 3
          ? data.short.filter(
              (t) => [...t].sort().join('') === [...w].sort().join('') && near(w, t),
            )
          : w.length >= 5
            ? data.lexicon.filter((t) => near(w, t))
            : [];
      if (choices.length > 1) uncertain = true;
      return choices.length === 1 ? choices[0] : w;
    });
  return { text, uncertain };
}
type Plan = { kind: string; ids: number[]; topic?: string };
const matches = (p: string, q: string) => new RegExp(p).test(q);
const employer = (s: string) => data.roles.find((r) => matches('\\b(' + r.alias + ')\\b', s));
const project = (s: string) => data.projects.find((p) => matches(p.mention, s));
const topic = (s: string) => data.topics.find(([, p]) => matches(String(p), s));
export function employment(input: string, prev = ''): Plan | undefined {
  const q = normalize(input).replace(/\b(hcl|wipro) technologies\b/g, '$1'),
    prior = normalize(prev);
  const has = (k: keyof typeof data.patterns) => matches(data.patterns[k], q);
  const plan = (kind: string, ids: number[] = [], topic?: string) => ({ kind, ids, topic });
  if (/\d\s*%/.test(input)) return plan('unknown');
  for (const key of ['outside', 'scope', 'private', 'unknown'] as const)
    if (has(key)) return plan(key);
  const explicit = employer(q.replace(/before hcl/g, '')),
    active =
      employer(prior) ??
      data.roles.find((r) => r.projects.includes(project(prior)?.overview ?? -1));
  if (has('tenure') && topic(q)) return plan('unknown');
  if (has('tenure'))
    return plan('tenure', explicit ? [explicit.role] : data.roles.map((r) => r.role));
  const period = has('intern')
    ? 'internship'
    : has('previous')
      ? 'previous'
      : has('current')
        ? 'current'
        : null;
  const tech = topic(q);
  const named = project(q);
  const carry =
    !period &&
    !explicit &&
    has('projectFollow') &&
    !/\b(switch|instead|different|another|new topic)\b/.test(q);
  const p =
    named ??
    (carry && (!tech || /\b(it|its|this|that|there)\b/.test(q)) ? project(prior) : undefined);
  if (p) {
    const owner = data.roles.find((r) => r.projects.includes(p.overview));
    if ((explicit && explicit !== owner) || (period && owner?.period !== period))
      return plan('unsupported');
    if (explicit && has('ownership')) return plan('projects', [explicit.role, p.overview], p.key);
    const facet = Object.entries(p.facets).find(([re]) => matches(re, q))?.[1];
    const ids = has('impact')
      ? [p.impact, p.overview]
      : /challenge|problem|difficult/.test(q)
        ? [p.challenge, p.technical[0], p.impact]
        : /stack|technologies|frameworks/.test(q)
          ? [p.stack, ...p.technical]
          : has('simple')
            ? [p.overview, p.impact]
            : (facet ??
              (has('technical') || has('follow') ? p.technical : [p.overview, ...p.technical]));
    return plan('project', ids, p.key);
  }
  if (has('intro') && !tech && !period && !explicit) return plan('intro', [1]);
  const role =
    explicit ??
    (period ? data.roles.find((r) => r.period === period) : undefined) ??
    (has('follow') || has('duty') || has('stack') ? active : undefined);
  if (has('impact')) {
    const ps = data.projects.filter((p) => !role || role.projects.includes(p.overview));
    return plan('impact', ps.length ? ps.map((p) => p.impact) : (role?.duties ?? []));
  }
  if (has('job') && !role && !tech && !has('duty'))
    return plan(
      'get_work_experience',
      data.roles.map((r) => r.role),
    );
  if (!role && has('duty') && /\b(there|that company)\b/.test(q)) return plan('clarifyEmployer');
  if (role || has('duty') || (has('current') && has('work'))) {
    const r = role ?? data.roles[0],
      title = knowledge.find((x) => x.id === r.role)!.title;
    if (has('project')) return plan('projects', [r.role, ...r.projects], title);
    if (tech && !has('duty')) {
      const allowed = new Set([
        ...r.duties,
        ...data.projects.filter((p) => r.projects.includes(p.overview)).flatMap((p) => p.records),
      ]);
      const ids = (tech[2] as number[]).filter((n) => allowed.has(n));
      return ids.length ? plan('technology', ids, title) : plan('unsupported');
    }
    const kind = has('stack') ? 'stack' : 'duties';
    return plan(kind, [r.role, ...r[kind]], title);
  }
  if (/\bprojects\b/.test(q) && !tech)
    return plan(
      'search_projects',
      data.projects.map((p) => p.overview),
    );
  if (tech && !/skills|toolkit/.test(q)) {
    const focus = String(tech[0]);
    const anchor =
      ({ rag: 'knowledge discovery', langgraph: 'ticket agent' } as Record<string, string>)[
        focus
      ] ?? focus;
    return plan('tech_' + focus, tech[2] as number[], anchor);
  }
  if (has('follow') && topic(prior) && !has('named') && !has('job')) return employment(prior);
  if (has('ambiguous') && !has('named') && !has('job')) return plan('clarify');
}

import data from '../knowledge_base/employment.json' with { type: 'json' };
const normalize = (s: string) =>
  s
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[\W_]+/g, ' ')
    .trim();
export function employment(input: string, prev = '') {
  const q = normalize(input).replace(/\b(hcl|wipro) technologies\b/g, '$1'),
    prior = normalize(prev);
  const has = (key: keyof typeof data.patterns, s = q) => new RegExp(data.patterns[key]).test(s);
  const employer = (s: string) =>
    data.roles.find((r) => new RegExp('\\b(' + r.alias + ')\\b').test(s));
  if (has('scope')) return { ids: [], kind: 'scope' };
  const explicit = employer(q);
  const follow = has('follow') || has('duty') || has('stack');
  const anchor = !explicit && !has('current') && !has('previous') && follow ? prior : '';
  const period = has('intern') ? 'internship' : has('previous') ? 'previous' : 'current';
  const role = explicit ?? employer(anchor) ?? data.roles.find((r) => r.period === period)!;
  const named = has('named');
  if (
    !explicit &&
    !named &&
    !has('current') &&
    !has('previous') &&
    (has('ambiguous') || has('follow')) &&
    has('named', prior)
  )
    return;
  if (
    explicit ||
    has('intern') ||
    has('duty') ||
    has('previous') ||
    (has('current') && has('work')) ||
    (anchor && (employer(anchor) || has('duty', anchor)))
  ) {
    const kind = has('project') ? 'projects' : has('stack') ? 'stack' : 'duties';
    return { ids: [role.role, ...role[kind]], kind };
  }
  if (has('ambiguous') && !named && !/\bprojects\b/.test(q)) return { ids: [], kind: 'clarify' };
}

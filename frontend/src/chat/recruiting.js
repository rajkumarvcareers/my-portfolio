import profile from '../../../knowledge_base/employment.json' with { type: 'json' };
import { knowledge } from '../../../shared/knowledge.ts';
import { restricted } from '../../../shared/search.ts';
import { memory, route } from './route';
const rules = profile.recruiting;
const test = (pattern, text) => new RegExp(pattern, 'i').test(text);
const clean = (text) =>
  text
    .toLowerCase()
    .replaceAll('é', 'e')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
const row = (id) => knowledge.find((d) => d.id === id);
const role = (text) => profile.roles.find((r) => test('\\b(?:' + r.alias + ')\\b', text));
const current = profile.roles.find((r) => r.period === 'current');
function split(input) {
  const parts = input.split(new RegExp(rules.boundary, 'i')).map(clean).filter(Boolean);
  return parts.length > 1 && parts.filter((q) => test(rules.part, q)).length >= 2
    ? parts
    : [clean(input)];
}
function hiring(q, prev) {
  const mode = Object.keys(rules.joinModes).find((k) => test(rules.joinModes[k], q)) || 'notice';
  if (
    mode !== 'unknownDate' &&
    !test(rules.join, q) &&
    !(test(rules.join, prev) && test(rules.follow, q))
  )
    return;
  if (test(rules.nonWork, q) || test(rules.protected, q)) return;
  if (test(rules.private, q) || restricted(q.replace(/availability|available to/g, ''))) return;
  if (test(profile.routing.entity, q) && !role(q) && !test(rules.joinException, q)) return;
  const r = role(q) || current;
  if (!r.availability) return;
  return {
    answer: rules.joinAnswers[mode].replace(/\{(\w+)\}/g, (_, k) => r.availability[k]),
    rows: mode === 'unknownDate' ? [] : [row(r.role)],
    state: memory('joining', 'notice period'),
    tool: 'joining',
    mode,
  };
}
// All parts are resolved locally. Never forward a mixed private/public prompt.
export function recruiting(input, prior) {
  if (test(rules.unsafe, input)) return;
  const prev =
    prior?.hasJoining && test(rules.follow, clean(input))
      ? 'notice period'
      : clean(typeof prior === 'string' ? prior : prior?.topic || '');
  const parts = split(input);
  const start = performance.now();
  const direct = hiring(parts[0], prev);
  if (parts.length === 1 && !direct && !restricted(input) && test(rules.protected, parts[0]))
    return {
      answer: test(rules.private, parts[0]) ? rules.privateAnswer : rules.unknown,
      tool: 'private',
      rows: [],
      ms: 0,
      state: prior,
    };
  if (parts.length === 1)
    return direct && { ...direct, context: direct.state.topic, ms: performance.now() - start };
  let project = '',
    calc = null;
  let state = prior,
    employer = prior?.active_employer || '',
    resume = false;
  const answers = new Map(),
    evidence = new Map();
  for (const part of parts) {
    const q = Object.entries(rules.canonical).find(([p]) => test(p, part))?.[1] || part;
    const explicit = role(q);
    if (explicit) employer = row(explicit.role).title;
    let result = hiring(q, answers.has('joining') ? 'notice period' : prev);
    const pay = test(profile.routing.payQuestion, q);
    if (!result && (restricted(q) || test(rules.protected, q)) && !pay)
      result = { answer: test(rules.private, q) ? rules.privateAnswer : rules.unknown };
    if (!result && /\b(?:email|phone|mobile|contact|linkedin)\b/.test(q)) {
      const contact = row(55),
        fields = contact.text.split(' · ');
      result = {
        answer: /email/.test(q)
          ? fields[0]
          : /phone|mobile/.test(q)
            ? fields[1]
            : /linkedin/.test(q)
              ? fields[2]
              : fields.join('\n'),
        rows: [contact],
      };
    }
    if (!result && /\b(?:resume|cv)\b/.test(q)) {
      resume = true;
      result = { answer: 'Use Download PDF to save Raj’s résumé.' };
    }
    if (!result) {
      const scoped =
        employer &&
        !explicit &&
        !/current|previous|now/.test(q) &&
        /location|city|designation|there|that company/.test(q);
      const simple = route(q, scoped ? memory('employment', employer) : state);
      if (simple.answer) result = simple;
      else {
        const scope =
          explicit ||
          (/previous|there|that company/.test(q)
            ? /previous/.test(q)
              ? profile.roles.find((r) => r.period === 'previous')
              : role(employer)
            : null);
        const brief = (scope?.period === 'previous' ? rules.previousBriefs : rules.briefs).find(
          ([p]) => test(p, q),
        );
        if (brief && scope?.period !== 'internship')
          result = { answer: brief[2], rows: brief[1].map(row), state: memory('topic', q) };
      }
    }
    const answer = result?.answer || rules.unknown;
    const key = result?.mode && result.mode !== 'unknownDate' ? 'joining' : answer;
    if (key !== 'joining' || !answers.has(key) || result.mode !== 'notice')
      answers.set(key, answer);
    for (const r of result?.rows || []) evidence.set(r.id, r);
    if (result?.state) state = result.state;
    if (result?.tool === 'tenure') calc = result.state;
    const named = profile.projects.find((p) => test(p.mention, q));
    if (named && result?.rows?.some((d) => d.id === named.overview)) project = named.key;
    if (result?.state?.active_employer) employer = result.state.active_employer;
  }
  const next = {
    ...(typeof state === 'string' ? memory('topic', state) : state),
    hasJoining: answers.has('joining'),
    active_employer: employer || null,
  };
  if (project) {
    next.active_project = project;
    next.topic = project;
  }
  if (calc) next.calculation = calc;
  return {
    answer: [...answers.values()].join('\n\n'),
    rows: [...evidence.values()],
    ms: performance.now() - start,
    tool: resume ? 'download_resume' : 'profile',
    state: next,
    context: next.topic,
  };
}

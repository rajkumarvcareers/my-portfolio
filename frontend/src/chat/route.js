import data from '../../../knowledge_base/employment.json' with { type: 'json' };
import { knowledge } from '../../../shared/knowledge.ts';
import { correct } from '../../../shared/employment.ts';
import { academicAnswer } from './local';
import { restricted } from '../../../shared/search.ts';
import { tenureAnswer } from '../../../shared/tenure.ts';

const rules = data.routing;
const jobs = data.roles.map((r) => ({
  ...r,
  row: knowledge.find((d) => d.id === r.role),
  match: new RegExp('\\b(?:' + r.alias + ')\\b'),
}));
// Build employment metadata from the same records used for evidence.
for (const j of jobs) {
  const [role, dates] = j.row.text.split(' · ');
  const [start, end] = dates.split(' — ');
  const { city, state, country } = data.workplaces[j.workplaceKey];
  Object.assign(j, {
    city,
    place: [city, state, country].filter(Boolean).join(', '),
    roleName: role,
    workplace: j.row.title,
    start,
    end: end === 'Present' ? null : end,
    payroll: j.row.text.match(new RegExp(rules.payrollField))?.[1],
  });
}
const current = jobs.find((r) => r.period === 'current');
const names = jobs.map((j) => j.row.title).join(', ');
const norm = (s) =>
  s
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
const match = (k, q) => new RegExp(rules[k]).test(q);
const priorRole = (s) => jobs.find((j) => j.match.test(norm(s)));
export function memory(intent, topic = '', filter = null) {
  const project = data.projects.find((p) => p.key === topic);
  const employer = priorRole(topic) || jobs.find((r) => r.projects.includes(project?.overview));
  return {
    intent,
    topic,
    active_employer: employer?.row.title || null,
    active_project: project?.key || null,
    employment_type: filter,
    include_internship: filter ? filter !== 'full_time' : null,
  };
}
export function route(input, prior) {
  const state =
    typeof prior === 'string'
      ? memory(
          new RegExp(data.patterns.tenure).test(norm(prior)) ||
            match('duration', norm(prior)) ||
            (/intern/i.test(prior) && (match('omit', norm(prior)) || match('add', norm(prior))))
            ? 'calculate_experience'
            : 'topic',
          prior,
        )
      : prior;
  const start = performance.now();
  const local = (answer, tool, rows = [], next = state) => ({
    answer,
    tool,
    rows,
    ms: performance.now() - start,
    context: next.topic,
    state: next,
  });
  const raw = norm(input);
  for (const [p, a] of rules.social)
    if (new RegExp('^(?:' + p + ')$').test(raw)) return local(a, 'social');
  const q = norm(correct(input).text).replace(new RegExp(rules.prefix), '');
  if (restricted(input) && !match('payQuestion', q)) return { q: input, prev: '' };
  const job = priorRole(q),
    previous = priorRole(state.active_employer || state.topic);
  if (/\b(?:mobile|phone|email|linkedin|contact|resume|cv)\b/.test(q))
    return { q: input, prev: '' };
  if (match('academic', q) || new RegExp(rules.attributes.education).test(q)) {
    const row = knowledge.find((d) => d.section === 'education');
    return local(academicAnswer(row), 'education', [row], memory('education'));
  }
  const entity = q.match(new RegExp(rules.entity))?.[1];
  if (
    entity &&
    (match('job', q) || match('notice', q)) &&
    !jobs.some((j) => new RegExp('^(?:' + j.alias + ')\\b').test(entity)) &&
    !match('excludeEntity', entity)
  ) {
    const name = entity
      .split(/ (?:as|in|from|during|before|after|for|and|or|last|since|on|with|using)\b/)[0]
      .slice(0, 60)
      .replace(/\b[a-z]/g, (c) => c.toUpperCase());
    return local(
      'Raj’s profile does not list employment at ' +
        name +
        '. His documented employers are ' +
        names +
        '.',
      'employer',
      jobs.map((j) => j.row),
      memory('unknown_employer'),
    );
  }
  if (match('notice', q)) {
    const r = job || current;
    const period = r.row.text.match(new RegExp(rules.noticeField))?.[1];
    return local(
      period
        ? 'Raj’s official notice period is ' + period + '.'
        : 'The notice period for that role is not documented.',
      'notice',
      [r.row],
      memory('notice', r.workplace),
    );
  }
  // Resolve the field independently of the employer. A correction can
  // retain Wipro even when it no longer contains the employer's name.
  let field = Object.keys(rules.attributes).find((key) =>
    new RegExp(rules.attributes[key]).test(q),
  );
  const short = job ? q.replace(job.match, 'employer') : q;
  if (
    !field &&
    match('attributeFollow', short) &&
    ['location', 'city', 'designation'].includes(state.intent)
  )
    field = state.intent;
  if (field && Object.hasOwn(rules.unspecified, field))
    return local(rules.unspecified[field], field, [], memory(field));
  if (field === 'skills') return { q: 'technical skills', prev: '' };
  if (
    field &&
    !match('payroll', q) &&
    !match('duration', q) &&
    !new RegExp(data.patterns.tenure).test(q)
  ) {
    const period = /\bintern(ship)?\b/.test(q)
      ? 'internship'
      : new RegExp(data.patterns.previous).test(q)
        ? 'previous'
        : match('nowPlace', q)
          ? 'current'
          : match('pastPlace', q) && !previous
            ? 'previous'
            : null;
    if (!period && !job && state.intent === 'unknown_employer')
      return local('Which documented employer do you mean — ' + names + '?', 'clarifyEmployer');
    const r = job || jobs.find((j) => j.period === period) || previous || current;
    const answer = {
      city: r.city + '.',
      location: rules.locationTemplates[r.period]
        .replace('{employer}', r.workplace)
        .replace('{place}', r.place),
      designation: r.roleName + (job ? ' at ' + r.workplace : '') + '.',
      employer: r.workplace + '.',
    }[field];
    return local(answer, field, [r.row], memory(field, r.workplace));
  }
  if (
    match('payQuestion', q) ||
    (match('payroll', q) && !new RegExp(data.patterns.tenure).test(q))
  ) {
    const r = job || (/there|that company/.test(q) ? previous : null) || current;
    if (r.payroll && match('payName', q))
      return local(r.payroll + '.', 'payroll', [r.row], memory('employment', r.workplace));
    const answer = r.payroll
      ? 'Raj works at ' + r.row.title + ' and is on the payroll of ' + r.payroll + '.'
      : 'Raj’s profile does not identify a separate payroll employer for ' + r.row.title + '.';
    return local(
      answer + (/role|designation/.test(q) ? ' His role is ' + r.roleName + '.' : ''),
      'payroll',
      [r.row],
      memory('employment', r.row.title),
    );
  }
  const calc = state.intent === 'calculate_experience';
  const follow =
    calc &&
    match('follow', job ? q.replace(job.match, 'employer').replace(/ technologies\b/, '') : q);
  const omit = match('omit', q),
    add = match('add', q);
  const duration =
    new RegExp(data.patterns.tenure).test(q) ||
    match('duration', q) ||
    follow ||
    ((omit || add) && (/intern/.test(q) || (calc && /\b(it|that|internship|full time)\b/.test(q))));
  if (duration && !match('tech', q) && !/\d\s*%/.test(input)) {
    const single =
      job ||
      (/there|that company/.test(q) ? previous : null) ||
      jobs.find(
        (r) =>
          (r.period === 'previous' && /previous/.test(q)) ||
          (r.period === 'current' && /current/.test(q)),
      );
    const filter = omit
      ? 'full_time'
      : !add && /intern/.test(q) && !/overall|total/.test(q)
        ? 'internship'
        : single?.period === 'internship'
          ? 'internship'
          : single
            ? 'full_time'
            : 'all';
    const rows = (single ? [single] : jobs).map((r) => r.row);
    const answer = tenureAnswer(
      rows,
      filter === 'full_time'
        ? 'full time'
        : filter === 'internship'
          ? 'internship'
          : 'total experience',
    );
    return local(
      answer,
      'tenure',
      rows,
      memory('calculate_experience', single?.row.title || 'total experience', filter),
    );
  }
  if (match('role', q) && (job || previous || /there/.test(q))) {
    const r = job || previous;
    return r
      ? local(
          'At ' +
            r.row.title +
            ', Raj ' +
            (r.period === 'current' ? 'works' : 'worked') +
            ' as ' +
            r.roleName +
            '.',
          'role',
          [r.row],
          memory('employment', r.row.title),
        )
      : local('Which employer do you mean — ' + names + '?', 'clarifyEmployer');
  }
  return { q: raw !== raw.replace(new RegExp(rules.prefix), '') ? q : input, prev: state.topic };
}

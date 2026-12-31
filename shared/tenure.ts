import type { Passage } from './knowledge.ts';
const months = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');
function ordinal(label: string) {
  const [month, year] = label.split(' ');
  const n = months.indexOf(month);
  if (n < 0 || !/^\d{4}$/.test(year)) throw Error('Invalid employment date');
  return Number(year) * 12 + n;
}
export function experience(rows: Passage[], now = new Date()) {
  // Each dated month is counted once, including a partially worked month.
  const end = now.getUTCFullYear() * 12 + now.getUTCMonth();
  const all = new Set<number>(),
    full = new Set<number>(),
    intern = new Set<number>();
  for (const row of rows) {
    const [title, dates] = row.text.split(' · ');
    const [from, to] = dates.split(' — ');
    const stop = to === 'Present' ? end : Math.min(ordinal(to), end);
    for (let m = ordinal(from); m <= stop; m++) {
      all.add(m);
      (/intern/i.test(title) ? intern : full).add(m);
    }
  }
  return { total: all.size, full: full.size, intern: intern.size, start: Math.min(...all) };
}
export function tenureAnswer(rows: Passage[], q: string, now = new Date()) {
  const { total, full, intern, start } = experience(rows, now);
  if (!total) return 'I couldn’t verify any completed employment dates for that period.';
  const since = new Date(Date.UTC(Math.floor(start / 12), start % 12, 1)).toLocaleDateString(
    'en-US',
    { year: 'numeric', month: 'long', timeZone: 'UTC' },
  );
  const period = (n: number) =>
    [
      Math.floor(n / 12)
        ? Math.floor(n / 12) + ' year' + (Math.floor(n / 12) === 1 ? '' : 's')
        : '',
      n % 12 ? (n % 12) + ' month' + (n % 12 === 1 ? '' : 's') : '',
    ]
      .filter(Boolean)
      .join(' and ');
  if (rows.length === 1)
    return (
      'Raj’s documented time at ' +
      rows[0].title +
      ' spans about ' +
      period(total) +
      ', starting in ' +
      since +
      '.'
    );
  if (/full[- ]time|without|exclud/i.test(q))
    return 'Raj has about ' + period(full) + ' of full-time experience, excluding his internship.';
  if (/intern/i.test(q) && !/includ|total|overall/i.test(q))
    return 'His internship spanned ' + period(intern) + ', starting in ' + since + '.';
  return (
    'Raj has ' +
    (total >= 12
      ? Math.floor(total / 12) + (total % 12 ? '+' : '') + ' year' + (total >= 24 ? 's' : '')
      : period(total)) +
    ' of hands-on experience since ' +
    since +
    ', including his internship. That covers about ' +
    period(full) +
    ' of full-time work and ' +
    period(intern) +
    ' as an intern.'
  );
}

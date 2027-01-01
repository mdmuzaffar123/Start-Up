/** The dashboard's and the reports' dates. They live in the address bar, so the browser's Back button works. */
import { addDays, date, dateDay, daysBetween, month, monthEnd, monthStart } from './format';

export type Range = { start: string; end: string };
export type Preset = { id: string; label: string };
export const PRESETS: readonly Preset[] = [
  { id: 'today', label: 'Today' },
  { id: '7', label: '7 days' },
  { id: '30', label: '30 days' },
  { id: '12m', label: '12 months' },
];
export const REPORT_PRESETS: readonly Preset[] = [
  { id: 'month', label: 'This month' },
  { id: 'last', label: 'Last month' },
  { id: 'year', label: 'This tax year' },
  { id: 'lastyear', label: 'Last tax year' },
];

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const real = (day: string | null): day is string => !!day && DAY.test(day) && !Number.isNaN(Date.parse(day));

export function preset(id: string | null, today: string): Range {
  if (id === 'today') return { start: today, end: today };
  if (id === '7') return { start: addDays(today, -6), end: today };
  if (id === 'month') return { start: monthStart(today), end: today };
  if (id === 'last') return monthRange(monthStart(today, 1), today);
  if (id === 'year' || id === 'lastyear') {
    const april = Number(today.slice(0, 4)) - (today.slice(5) < '04-01' ? 1 : 0); // India's tax year starts on 1 April
    return id === 'year' ? { start: `${april}-04-01`, end: today } : { start: `${april - 1}-04-01`, end: `${april}-03-31` };
  }
  if (id === '12m') return { start: monthStart(today, 11), end: today };
  return { start: addDays(today, -29), end: today };
}

export function readRange(search: URLSearchParams, today: string, presets: readonly Preset[], first: string): Range & { preset: string | null } {
  const from = search.get('from');
  const to = search.get('to');
  if (real(from) && real(to) && from <= to && to <= today) return { start: from, end: to, preset: null };
  const asked = search.get('p');
  const id = presets.some((p) => p.id === asked) ? asked! : first;
  return { ...preset(id, today), preset: id };
}

const wholeMonth = ({ start, end }: Range, today: string) =>
  start !== end && start === monthStart(start) && monthStart(end) === start && (end === monthEnd(start) || end === today);

export const monthRange = (day: string, today: string): Range => {
  const end = monthEnd(day);
  return { start: monthStart(day), end: end > today ? today : end };
};

/** The period just before (-1) or after (1); null when that would be in the future. */
export function shift(r: Range, by: -1 | 1, today: string): Range | null {
  if (by === 1 && r.end >= today) return null;
  if (wholeMonth(r, today)) return monthRange(monthStart(r.start, -by), today);
  const n = (daysBetween(r.start, r.end) + 1) * by;
  const end = addDays(r.end, n);
  return end > today ? { start: addDays(today, -daysBetween(r.start, r.end)), end: today } : { start: addDays(r.start, n), end };
}

export function rangeName(r: Range, today: string) {
  if (r.start === r.end) return r.start === today ? `Today, ${dateDay(today)}` : date(r.start);
  if (wholeMonth(r, today)) return month(r.start);
  return `${date(r.start)} – ${date(r.end)}`;
}

export function beforeName(r: Range, today: string) {
  const n = daysBetween(r.start, r.end) + 1;
  if (n === 1) return r.start === today ? 'yesterday by this time' : 'the day before';
  return `the ${n} days before`;
}

/** The dashboard's dates. They live in the address bar, so the browser's Back button works. */
import { addDays, date, dateDay, daysBetween, month, monthEnd, monthStart } from './format';

export type Range = { start: string; end: string };
export const PRESETS = [
  { id: 'today', label: 'Today' },
  { id: '7', label: '7 days' },
  { id: '30', label: '30 days' },
  { id: '12m', label: '12 months' },
] as const;

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const real = (day: string | null): day is string => !!day && DAY.test(day) && !Number.isNaN(Date.parse(day));

export function preset(id: string | null, today: string): Range {
  if (id === 'today') return { start: today, end: today };
  if (id === '7') return { start: addDays(today, -6), end: today };
  if (id === '12m') return { start: monthStart(today, 11), end: today };
  return { start: addDays(today, -29), end: today };
}

export function readRange(search: URLSearchParams, today: string): Range & { preset: string | null } {
  const from = search.get('from');
  const to = search.get('to');
  if (real(from) && real(to) && from <= to && to <= today) return { start: from, end: to, preset: null };
  const id = search.get('p') ?? '30';
  return { ...preset(id, today), preset: PRESETS.some((p) => p.id === id) ? id : '30' };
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

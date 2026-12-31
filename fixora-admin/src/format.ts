/** Dates are "2026-12-31" strings in Indian time, whatever clock this computer has. */
const ZONE = 'Asia/Kolkata';

export const inr = (n: number) => `${n < 0 ? '−' : ''}₹${Math.abs(Math.round(n)).toLocaleString('en-IN')}`;
export const num = (n: number) => n.toLocaleString('en-IN');

/** For chart axes: ₹15k, ₹2.5L. */
export function inrShort(n: number) {
  if (n >= 1e7) return `₹${+(n / 1e7).toFixed(1)}Cr`;
  if (n >= 1e5) return `₹${+(n / 1e5).toFixed(1)}L`;
  if (n >= 1e3) return `₹${+(n / 1e3).toFixed(1)}k`;
  return `₹${n}`;
}

export const plural = (n: number, one: string, many = `${one}s`) => `${num(n)} ${n === 1 ? one : many}`;

export const todayIst = () => new Date().toLocaleDateString('en-CA', { timeZone: ZONE });

const utc = (day: string) => new Date(`${day}T00:00:00Z`);
const show = (day: string, options: Intl.DateTimeFormatOptions) => utc(day).toLocaleDateString('en-IN', { ...options, timeZone: 'UTC' });

export const addDays = (day: string, n: number) => new Date(utc(day).getTime() + n * 864e5).toISOString().slice(0, 10);
export const daysBetween = (a: string, b: string) => Math.round((utc(b).getTime() - utc(a).getTime()) / 864e5);
export const monthStart = (day: string, back = 0) => {
  const d = utc(day);
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - back, 1)).toISOString().slice(0, 10);
};
export const monthEnd = (day: string) => addDays(monthStart(day, -1), -1);

export const date = (day: string) => show(day, { day: 'numeric', month: 'short', year: 'numeric' });
export const dateShort = (day: string) => show(day, { day: 'numeric', month: 'short' });
export const dateDay = (day: string) => show(day, { weekday: 'short', day: 'numeric', month: 'short' });
export const month = (day: string) => show(day, { month: 'long', year: 'numeric' });
export const monthShort = (day: string) => show(day, { month: 'short' });

/** "14" or "14:30" as 2 pm, 2:30 pm. */
export function clock(time: string) {
  const [h, m = '00'] = time.split(':');
  return `${+h % 12 || 12}${m === '00' ? '' : `:${m}`} ${+h < 12 ? 'am' : 'pm'}`;
}

/** A moment from the server, in Indian time. */
export const moment = (iso: string) =>
  new Date(iso).toLocaleString('en-IN', { timeZone: ZONE, day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' });
export const momentDate = (iso: string) => new Date(iso).toLocaleDateString('en-IN', { timeZone: ZONE, day: 'numeric', month: 'short', year: 'numeric' });

export const phone = (p: string) => (/^\+91\d{10}$/.test(p) ? `+91 ${p.slice(3, 8)} ${p.slice(8)}` : p);

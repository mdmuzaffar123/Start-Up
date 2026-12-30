/**
 * Which visit times can be booked. The backend has the final say
 * (`app/services/slots.py`); keep the two in step.
 * Dates are "YYYY-MM-DD" and times "HH:MM", always Indian time.
 */
export type Slot = { date: string; time: string };

export const SLOT_TIMES = ['08:00', '09:00', '10:00', '11:00', '12:00', '13:00', '15:00', '16:00', '17:00'];
const DAYS_AHEAD = 5;
const LEAD_MINUTES = 60;

const DAY_MS = 24 * 60 * 60 * 1000;
const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;
const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const pad = (n: number) => String(n).padStart(2, '0');

/** A Date whose UTC fields read as Indian wall-clock time. */
const toIst = (ms: number) => new Date(ms + IST_OFFSET_MS);
const today = () => toIst(Date.now()).toISOString().slice(0, 10);

/** The dates offered in the picker, starting today. */
export function bookableDates(): string[] {
  const start = Date.parse(today());
  return Array.from({ length: DAYS_AHEAD }, (_, i) => new Date(start + i * DAY_MS).toISOString().slice(0, 10));
}

export function isOpen({ date, time }: Slot): boolean {
  return Date.parse(`${date}T${time}:00+05:30`) - Date.now() >= LEAD_MINUTES * 60 * 1000;
}

export function firstOpenSlot(): Slot {
  const dates = bookableDates();
  for (const date of dates) {
    const time = SLOT_TIMES.find((t) => isOpen({ date, time: t }));
    if (time) return { date, time };
  }
  return { date: dates[1], time: SLOT_TIMES[0] };
}

/** "2026-12-31" -> { dow: 'Today' | 'Thu', day: '31', mon: 'Dec' } */
export function dateParts(date: string): { dow: string; day: string; mon: string } {
  const d = new Date(Date.parse(date));
  return { dow: date === today() ? 'Today' : DOW[d.getUTCDay()], day: pad(d.getUTCDate()), mon: MON[d.getUTCMonth()] };
}

/** "15:00" -> "03:00 PM" */
export function formatTime(time: string): string {
  const [h, m] = time.split(':').map(Number);
  return `${pad(h % 12 || 12)}:${pad(m)} ${h < 12 ? 'AM' : 'PM'}`;
}

/** "Thu, 31 Dec · 11:00 AM" */
export function formatSlot({ date, time }: Slot): string {
  const p = dateParts(date);
  return `${p.dow}, ${p.day} ${p.mon} · ${formatTime(time)}`;
}

/** A server timestamp in Indian time: "31 Dec 2026, 04:12 PM" */
export function formatMoment(iso: string): string {
  const d = toIst(Date.parse(iso));
  return `${pad(d.getUTCDate())} ${MON[d.getUTCMonth()]} ${d.getUTCFullYear()}, ${formatTime(`${d.getUTCHours()}:${d.getUTCMinutes()}`)}`;
}

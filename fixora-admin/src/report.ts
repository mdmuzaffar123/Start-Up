import { date, inr, num } from './format';
import type { Cell, ReportColumn, ReportTable } from './types';

export function show(value: Cell, { kind }: ReportColumn) {
  if (value === null || value === '') return '';
  if (kind === 'day' && /^\d/.test(String(value))) return date(String(value));
  if (typeof value !== 'number') return value;
  return kind === 'money' ? inr(value) : kind === 'percent' ? `${num(value)}%` : kind === 'rating' ? `${value} ★` : num(value);
}

/** Opens in Excel and Google Sheets. Money stays a plain number there, so it can be added up. */
export function csv({ columns, rows, total }: ReportTable) {
  const cell = (value: Cell) => {
    if (value === null) return '';
    if (typeof value === 'number') return String(value);
    // Excel would run a name that starts like a formula.
    const text = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
    return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
  };
  const heads = columns.map((c) => (c.kind === 'money' ? `${c.label} (₹)` : c.kind === 'percent' ? `${c.label} (%)` : c.label));
  return '\uFEFF' + [heads, ...rows, ...(total ? [total] : [])].map((r) => r.map(cell).join(',')).join('\r\n');
}

export function download(name: string, text: string) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' }));
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
}

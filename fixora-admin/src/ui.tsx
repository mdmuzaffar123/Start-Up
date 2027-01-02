import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useCan, type Area } from './access';
import { toast, waking, type ApiError } from './api';
import { num, plural } from './format';
import type { BookingStatus, PaymentStatus, WorkerStatus } from './types';

// --- Icons: 24×24 outlines

const PATHS = {
  dashboard: 'M4 20V11M10 20V4M16 20v-7M21 20H3',
  bookings: 'M5 5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1ZM4 10h16M8 3v4M16 3v4M8.5 15l2.2 2.2L15.5 13',
  customers: 'M9 11.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7ZM2.5 20c.4-3.6 3-5.5 6.5-5.5s6.1 1.9 6.5 5.5M16 5a3.3 3.3 0 0 1 0 6.2M18.5 15c1.8.8 2.8 2.5 3 5',
  workers: 'M14.5 6.5a4.5 4.5 0 0 1 5.8-1.3l-2.9 2.9 1.5 1.5 2.9-2.9a4.5 4.5 0 0 1-6 5.7L8 20.2a2.1 2.1 0 0 1-3-3l7.8-7.8a4.5 4.5 0 0 1 1.7-2.9Z',
  services: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM16.5 13v7M13 16.5h7',
  offers: 'M4 7h16v3.5a1.5 1.5 0 0 0 0 3V17H4v-3.5a1.5 1.5 0 0 0 0-3V7ZM14.5 7v1.5M14.5 11.25v1.5M14.5 15.5V17',
  home: 'M8 3h8a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1ZM10 7h4M10 10h4M11 18h2',
  reports: 'M6 3h8l4 4v14H6V3ZM14 3v4h4M9 12h6M9 16h6',
  staff: 'M8 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM2.5 19c.3-3 2.4-5 5.5-5 1.3 0 2.4.3 3.3 1M17 12.500a2 2 0 1 0 0 4 2 2 0 0 0 0-4ZM17 16.500V21M17 19h2',
  settings: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 9.500a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5ZM9 19.500a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z',
  more: 'M4 7h16M4 12h16M4 17h16',
  support: 'M4 5h16v11H9.5L5 20v-4H4V5ZM8 9.5h8M8 12.5h5',
  activity: 'M12 21a9 9 0 1 0-8.5-6M3 20v-5h5M12 7.5V12l3 2',
  sun: 'M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M18.7 5.3l-1.4 1.4M6.7 17.3l-1.4 1.4',
  moon: 'M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5Z',
  logout: 'M14 4h5v16h-5M10 8l-4 4 4 4M6 12h9',
  left: 'M14.5 6l-6 6 6 6',
  right: 'M9.5 6l6 6-6 6',
  close: 'M6 6l12 12M18 6L6 18',
  search: 'M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13ZM15.5 15.5L20 20',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  up: 'M12 19V5M6 11l6-6 6 6',
  down: 'M12 5v14M6 13l6 6 6-6',
  table: 'M4 5h16v14H4zM4 10h16M4 14.5h16M10 10v9',
  star: 'M12 4l2.4 5 5.6.7-4.1 3.8 1.1 5.5-5-2.8-5 2.8 1.1-5.5L4 9.7 9.6 9z',
};
export type IconName = keyof typeof PATHS;
export const Icon = ({ name, size = 20 }: { name: IconName; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d={PATHS[name]} />
  </svg>
);

// --- Labels

type Tone = 'good' | 'warn' | 'bad' | 'info' | 'quiet';
export const Badge = ({ tone, children }: { tone: Tone; children: ReactNode }) => <span className={`badge ${tone}`}>{children}</span>;

export const BOOKING: Record<BookingStatus, [string, Tone]> = {
  confirmed: ['Needs a worker', 'warn'],
  assigned: ['Worker ready', 'info'],
  on_the_way: ['On the way', 'info'],
  in_progress: ['Working now', 'info'],
  completed: ['Done', 'good'],
  cancelled: ['Cancelled', 'quiet'],
};
export const BookingBadge = ({ status }: { status: BookingStatus }) => <Badge tone={BOOKING[status][1]}>{BOOKING[status][0]}</Badge>;

const WORKER: Record<WorkerStatus, [string, Tone]> = { pending: ['Waiting', 'warn'], approved: ['Approved', 'good'], rejected: ['Blocked', 'bad'] };
export const WorkerBadge = ({ status }: { status: WorkerStatus }) => <Badge tone={WORKER[status][1]}>{WORKER[status][0]}</Badge>;

/** Not paid is only a problem once the work is done. */
export function paidText(status: PaymentStatus, booking: BookingStatus) {
  if (booking === 'cancelled') return status === 'refunded' ? 'Refunded' : '—';
  return { paid: 'Paid online', collected: 'Paid to worker', refunded: 'Refunded', due: booking === 'completed' ? 'Not paid' : 'Pay later' }[status];
}

export const Rating = ({ value }: { value: number | null }) => (value ? <span className="rating"><Icon name="star" size={14} />{value}</span> : <>—</>);

/** A link to another page, or only its text for staff who can't open that page. */
export function To({ area, to, children }: { area: Area; to: string; children: ReactNode }) {
  return useCan()(area) ? <Link to={to}>{children}</Link> : <>{children}</>;
}

// --- States

export const Failed = ({ error, retry }: { error: ApiError; retry: () => void }) => (
  <div className="state" role="alert">
    <p>{error.message}</p>
    <button className="btn" onClick={retry}>Try again</button>
  </div>
);
export const Loading = () => <div className="state" role="status">Loading…</div>;

const WAKING = { text: 'Connecting to the Fixora server… this can take a minute', bad: false };

export function Toast() {
  const said = toast.use();
  const t = waking.use() ? WAKING : said;
  useEffect(() => {
    if (!t || t === WAKING) return;
    const id = setTimeout(() => toast.set(null), t.bad ? 7000 : 3500);
    return () => clearTimeout(id);
  }, [t]);
  // A popover, because an open side panel covers everything else on the page.
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (t) ref.current?.hidePopover(), ref.current?.showPopover();
    else ref.current?.hidePopover();
  }, [t]);
  return (
    <div ref={ref} popover="manual" className={`toast${t?.bad ? ' bad' : ''}`} role="status">
      {t?.text}
    </div>
  );
}

// --- Dialogs

export function Modal({ title, side, onClose, children }: { title: ReactNode; side?: boolean; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const d = ref.current!;
    if (!d.open) d.showModal();
    return () => d.close();
  }, []);
  // Browsers close a dialog on repeated Esc even when it wants to ask something first: open it again and ask.
  const closed = () => {
    if (!ref.current || ref.current.open) return;
    ref.current.showModal();
    onClose();
  };
  return (
    <dialog
      ref={ref}
      onClose={closed}
      className={side ? 'side' : ''}
      aria-labelledby={id}
      onCancel={(e) => (e.preventDefault(), onClose())}
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="dialog">
        <header>
          <h2 id={id}>{title}</h2>
          <button className="icon" onClick={onClose} aria-label="Close"><Icon name="close" /></button>
        </header>
        {children}
      </div>
    </dialog>
  );
}

export function Confirm({ title, text, action, danger, busy, onYes, onClose }: {
  title: string; text: string; action: string; danger?: boolean; busy: boolean; onYes: () => void; onClose: () => void;
}) {
  return (
    <Modal title={title} onClose={onClose}>
      <p>{text}</p>
      <footer>
        <button className="btn" onClick={onClose}>Go back</button>
        <button className={`btn ${danger ? 'danger' : 'main'}`} disabled={busy} onClick={onYes}>{action}</button>
      </footer>
    </Modal>
  );
}

// --- Lists

/** The search box, filter and page number of a list, kept in the address bar. */
export function useList(defaults: Record<string, string>) {
  const [search, setSearch] = useSearchParams();
  const get = (key: string) => search.get(key) ?? defaults[key] ?? '';
  const set = (key: string, value: string) =>
    setSearch(
      (old) => {
        const next = new URLSearchParams(old);
        if (value === (defaults[key] ?? '')) next.delete(key);
        else next.set(key, value);
        if (key !== 'page') next.delete('page');
        return next;
      },
      { replace: key === 'q' }
    );
  const query = new URLSearchParams(Object.keys(defaults).map((k) => [k, get(k)]));
  return { get, set, query: query.toString(), search: search.size ? `?${search}` : '' };
}
type List = ReturnType<typeof useList>;

export function Search({ list, label }: { list: List; label: string }) {
  const [text, setText] = useState(list.get('q'));
  const shown = list.get('q');
  useEffect(() => setText(shown), [shown]);
  useEffect(() => {
    if (text === shown) return;
    const id = setTimeout(() => list.set('q', text), 300);
    return () => clearTimeout(id);
  }, [text]);
  return (
    <label className="search">
      <Icon name="search" size={18} />
      <input type="search" value={text} maxLength={80} onChange={(e) => setText(e.target.value)} placeholder={label} aria-label={label} />
    </label>
  );
}

export function Tabs({ list, name, options, label }: { list: List; name: string; options: [string, string][]; label: string }) {
  return (
    <div className="tabs" role="group" aria-label={label}>
      {options.map(([id, text]) => (
        <button key={id} aria-pressed={list.get(name) === id} onClick={() => list.set(name, id)}>{text}</button>
      ))}
    </div>
  );
}

export function Pager({ list, total, of }: { list: List; total: number; of: string }) {
  const page = Math.max(1, +list.get('page') || 1);
  const pages = Math.max(1, Math.ceil(total / 25));
  return (
    <div className="pager">
      <span>{total ? `${num((page - 1) * 25 + 1)}–${num(Math.min(page * 25, total))} of ` : ''}{plural(total, of)}</span>
      {pages > 1 && (
        <span>
          <button className="icon" disabled={page <= 1} onClick={() => list.set('page', String(page - 1))} aria-label="Previous page"><Icon name="left" /></button>
          Page {page} of {pages}
          <button className="icon" disabled={page >= pages} onClick={() => list.set('page', String(page + 1))} aria-label="Next page"><Icon name="right" /></button>
        </span>
      )}
    </div>
  );
}

export type Column<T> = { head: string; cell: (row: T) => ReactNode; right?: boolean; /** never on two lines */ short?: boolean; /** left out on phones */ extra?: boolean };
/** The first column is the link that opens the row; the whole row can be clicked. Without `link` it's only a list. */
export function DataTable<T>({ rows, columns, link, id, empty }: { rows: T[]; columns: Column<T>[]; link?: (r: T) => string; id: (r: T) => string | number; empty: string }) {
  if (!rows.length) return <div className="state">{empty}</div>;
  const cls = (c: Column<T>) => [c.right && 'right', c.short && 'short', c.extra && 'extra'].filter(Boolean).join(' ');
  return (
    <table className="list">
      <thead><tr>{columns.map((c) => <th key={c.head} className={cls(c)}>{c.head}</th>)}</tr></thead>
      <tbody>
        {rows.map((r) => (
          <tr key={id(r)}>
            {columns.map((c, i) => <td key={c.head} className={cls(c)}>{i || !link ? c.cell(r) : <Link to={link(r)}>{c.cell(r)}</Link>}</td>)}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export const Facts = ({ rows }: { rows: [string, ReactNode][] }) => (
  <dl className="facts">{rows.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
);
export const Section = ({ title, children }: { title: string; children: ReactNode }) => (
  <section className="part"><h3>{title}</h3>{children}</section>
);

// --- Forms

/** A whole number someone typed, or 0. */
export const whole = (text: string) => (/^\d+$/.test(text.trim()) ? Number(text) : 0);

export const Field = ({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) => (
  <label className="field"><span>{label}</span>{children}{hint && <small>{hint}</small>}</label>
);

/** A few choices, side by side. */
export const Choice = <T extends string>({ label, value, options, onPick }: { label: string; value: T; options: [T, string][]; onPick: (v: T) => void }) => (
  <div className="tabs" role="group" aria-label={label}>
    {options.map(([id, text]) => <button key={id} type="button" aria-pressed={value === id} onClick={() => value !== id && onPick(id)}>{text}</button>)}
  </div>
);

export const Call = ({ to, children }: { to: string; children: ReactNode }) => (to.startsWith('+') ? <a href={`tel:${to}`}>{children}</a> : <>{children}</>);

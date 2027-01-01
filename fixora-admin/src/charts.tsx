/** The dashboard's charts, drawn here so they match the site and work with a mouse, a finger or the keyboard. */
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { clock, date, dateShort, inr, inrShort, month, monthShort, num, plural, todayIst } from './format';
import type { Bucket, BusyCell, By, RankRow } from './types';
import { Icon } from './ui';

/** A card whose chart can also be read as a table. */
export function ChartCard({ title, note, table, children, className = '' }: { title: string; note?: ReactNode; table?: ReactNode; children: ReactNode; className?: string }) {
  const [asTable, setAsTable] = useState(false);
  return (
    <section className={`card ${className}`}>
      <header className="card-head">
        <div><h2>{title}</h2>{note && <p>{note}</p>}</div>
        {table && (
          <button className="small" aria-pressed={asTable} onClick={() => setAsTable(!asTable)}><Icon name="table" size={16} />{asTable ? 'Show chart' : 'Show table'}</button>
        )}
      </header>
      {asTable ? <div className="scroll">{table}</div> : children}
    </section>
  );
}

export const bucketName = (key: string, by: By) => (by === 'hour' ? `${clock(key)} – ${clock(String((+key + 1) % 24))}` : by === 'day' ? date(key) : by === 'week' ? `Week of ${date(key)}` : month(`${key}-01`));

const TOP = 12, BOTTOM = 26, LEFT = 50;

/** Round steps for the axis: 1, 2, 2.5 or 5 times a power of ten. */
function ticks(max: number, whole: boolean) {
  const rough = Math.max(max, whole ? 4 : 400) / 4;
  const power = 10 ** Math.floor(Math.log10(rough));
  let step = [1, 2, 2.5, 5, 10].find((m) => m * power >= rough)! * power;
  if (whole) step = Math.max(1, Math.ceil(step));
  const n = Math.max(1, Math.ceil(max / step));
  return Array.from({ length: n + 1 }, (_, i) => i * step);
}

type Geo = { x: (i: number) => number; y: (v: number) => number; band: number; base: number; active: number | null };

/** Axes, grid, the highlighted column, its details, and moving between columns. */
function Plot({ buckets, by, max, money, height, label, tip, onPick, children }: {
  buckets: Bucket[]; by: By; max: number; money?: boolean; height: number; label: string;
  tip: (b: Bucket) => ReactNode; onPick?: (b: Bucket) => void; children: (g: Geo) => ReactNode;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [active, setActive] = useState<number | null>(null);
  const touchedAlready = useRef(false);
  useEffect(() => {
    const seen = new ResizeObserver(([e]) => setWidth(e.contentRect.width));
    seen.observe(box.current!);
    return () => seen.disconnect();
  }, []);
  useEffect(() => setActive(null), [buckets]);

  const steps = ticks(max, !money);
  const base = height - BOTTOM;
  const band = Math.max(0, width - LEFT) / buckets.length;
  const y = (v: number) => base - (Math.max(0, v) / steps.at(-1)!) * (base - TOP);
  const x = (i: number) => LEFT + band * (i + 0.5);
  const every = Math.max(1, Math.ceil(56 / band));
  const name = (b: Bucket, i: number) =>
    by === 'hour' ? clock(b.key) : by === 'day' || by === 'week' ? dateShort(b.key) : monthShort(`${b.key}-01`) + (i === 0 || b.key.endsWith('-01') ? ` ’${b.key.slice(2, 4)}` : '');
  const at = (clientX: number) => {
    const i = Math.floor((clientX - box.current!.getBoundingClientRect().left - LEFT) / band);
    return i >= 0 && i < buckets.length ? i : null;
  };
  const shown = active !== null && buckets[active] ? active : null;

  function onKey(e: React.KeyboardEvent) {
    const last = buckets.length - 1;
    const to = { ArrowRight: Math.min(last, (shown ?? -1) + 1), ArrowLeft: Math.max(0, (shown ?? last + 1) - 1), Home: 0, End: last }[e.key];
    if (to !== undefined) e.preventDefault(), setActive(to);
    else if (e.key === 'Escape') setActive(null);
    else if ((e.key === 'Enter' || e.key === ' ') && shown !== null && onPick) e.preventDefault(), onPick(buckets[shown]);
  }

  return (
    <div
      ref={box}
      className={`plot${onPick ? ' can-pick' : ''}`}
      style={{ height }}
      tabIndex={0}
      role="application"
      aria-label={`${label}. Use the left and right arrow keys${onPick ? ', and Enter to open one' : ''}.`}
      onKeyDown={onKey}
      onBlur={() => setActive(null)}
      onPointerDown={(e) => {
        const i = at(e.clientX);
        touchedAlready.current = i === shown;
        setActive(i);
      }}
      onPointerMove={(e) => setActive(at(e.clientX))}
      onPointerLeave={(e) => e.pointerType === 'mouse' && setActive(null)}
      onClick={(e) => {
        const i = at(e.clientX);
        // On a phone the first tap shows the details, and the second opens it.
        const reading = (e.nativeEvent as PointerEvent).pointerType === 'touch' && !touchedAlready.current;
        if (i !== null && !reading) onPick?.(buckets[i]);
      }}
    >
      {width > 0 && (
        <svg width={width} height={height} aria-hidden>
          {steps.map((v) => (
            <g key={v}>
              <line x1={LEFT} x2={width} y1={y(v)} y2={y(v)} className={v ? 'grid' : 'axis'} />
              <text x={LEFT - 8} y={y(v) + 4} textAnchor="end">{money ? inrShort(v) : num(v)}</text>
            </g>
          ))}
          {shown !== null && <rect x={x(shown) - band / 2} y={TOP} width={band} height={base - TOP} className="hover" />}
          {children({ x, y, band, base, active: shown })}
          {/* Counted back from the newest, so that one always has its date. */}
          {buckets.map((b, i) => (buckets.length - 1 - i) % every === 0 && x(i) > LEFT + 12 && <text key={b.key} x={Math.min(x(i), width - 18)} y={height - 7} textAnchor="middle">{name(b, i)}</text>)}
        </svg>
      )}
      {shown !== null && (
        <div className="tip" role="status" style={x(shown) > width / 2 ? { right: width - x(shown) + band / 2 + 8 } : { left: x(shown) + band / 2 + 8 }}>
          <h4>{bucketName(buckets[shown].key, by)}</h4>
          {tip(buckets[shown])}
        </div>
      )}
    </div>
  );
}

export const PARTS = [
  { key: 'income', label: 'Fixora earns', color: 'var(--c-income)' },
  { key: 'workers', label: 'Workers get', color: 'var(--c-workers)' },
  { key: 'gst', label: 'GST to government', color: 'var(--c-gst)' },
] as const;

const TipRow = ({ color, value, label }: { color?: string; value: string; label: string }) => (
  <div className="tip-row"><i style={{ background: color }} /><b>{value}</b><span>{label}</span></div>
);

export function MoneyChart({ buckets, by, onPick }: { buckets: Bucket[]; by: By; onPick?: (b: Bucket) => void }) {
  return (
    <>
      <ul className="legend">{PARTS.map((p) => <li key={p.key}><i style={{ background: p.color }} />{p.label}</li>)}</ul>
      <Plot
        buckets={buckets} by={by} max={Math.max(...buckets.map((b) => b.sales))} money height={290} onPick={onPick}
        label="Money from finished jobs: what Fixora earned, what workers got, and GST"
        tip={(b) => (
          <>
            {PARTS.map((p) => <TipRow key={p.key} color={p.color} value={inr(b[p.key])} label={p.label} />)}
            <div className="tip-sum"><b>{inr(b.sales)}</b> from {plural(b.jobs, 'job')}</div>
            {b.key === todayIst() && <small>Today isn’t over yet. </small>}
            {onPick && <small>{matchMedia('(hover: none)').matches ? 'Tap again' : 'Click'} to see this {by}</small>}
          </>
        )}
      >
        {({ x, y, band, base }) => {
          const w = Math.max(2, Math.min(24, band * 0.64));
          return buckets.map((b, i) => {
            const parts = PARTS.filter((p) => b[p.key] > 0);
            let sum = 0;
            return (
              <g key={b.key} className="col">
                {parts.map((p, n) => {
                  const bottom = n ? y(sum) - 2 : base; // a gap between the parts
                  sum += b[p.key];
                  const top = Math.min(y(sum), bottom - 1);
                  const r = n === parts.length - 1 ? Math.min(4, w / 2, bottom - top) : 0;
                  const l = x(i) - w / 2;
                  return <path key={p.key} fill={p.color} d={`M${l} ${bottom}V${top + r}q0 ${-r} ${r} ${-r}H${l + w - r}q${r} 0 ${r} ${r}V${bottom}Z`} />;
                })}
              </g>
            );
          });
        }}
      </Plot>
    </>
  );
}

export const MoneyTable = ({ buckets, by }: { buckets: Bucket[]; by: By }) => (
  <table className="figures">
    <thead><tr><th>{by === 'hour' ? 'Time' : by === 'day' ? 'Day' : 'Month'}</th><th>Jobs</th><th>Customers paid</th><th>Workers get</th><th>GST</th><th>Fixora earns</th></tr></thead>
    <tbody>{buckets.map((b) => <tr key={b.key}><th>{bucketName(b.key, by)}</th><td>{num(b.jobs)}</td><td>{inr(b.sales)}</td><td>{inr(b.workers)}</td><td>{inr(b.gst)}</td><td><b>{inr(b.income)}</b></td></tr>)}</tbody>
  </table>
);

export function VisitorsChart({ buckets, by }: { buckets: Bucket[]; by: By }) {
  return (
    <Plot buckets={buckets} by={by} max={Math.max(...buckets.map((b) => b.visitors))} height={250} label="People who opened the app"
      tip={(b) => <><TipRow color="var(--c-income)" value={num(b.visitors)} label="opened the app" /><div className="tip-sum"><b>{num(b.newCustomers)}</b> new {b.newCustomers === 1 ? 'customer' : 'customers'} joined</div></>}
    >
      {({ x, y, base, active }) => {
        const line = buckets.map((b, i) => `${i ? 'L' : 'M'}${x(i)} ${y(b.visitors)}`).join('');
        const dot = active ?? buckets.length - 1;
        return (
          <>
            <path d={`${line}L${x(buckets.length - 1)} ${base}L${x(0)} ${base}Z`} className="wash" />
            <path d={line} className="line" />
            {active !== null && <line x1={x(active)} x2={x(active)} y1={TOP} y2={base} className="cross" />}
            <circle cx={x(dot)} cy={y(buckets[dot].visitors)} r="5" className="dot" />
          </>
        );
      }}
    </Plot>
  );
}

export const VisitorsTable = ({ buckets, by }: { buckets: Bucket[]; by: By }) => (
  <table className="figures">
    <thead><tr><th>{by === 'day' ? 'Day' : 'Month'}</th><th>Opened the app</th><th>New customers</th></tr></thead>
    <tbody>{buckets.map((b) => <tr key={b.key}><th>{bucketName(b.key, by)}</th><td>{num(b.visitors)}</td><td>{num(b.newCustomers)}</td></tr>)}</tbody>
  </table>
);

/** ₹100 as a hundred coins. */
export function Hundred({ income, workers, gst }: { income: number; workers: number; gst: number }) {
  const total = income + workers + gst;
  const exact = [income, workers, gst].map((v) => (Math.max(0, v) / total) * 100);
  const coins = exact.map(Math.floor);
  // Rounding down leaves a coin or two: they go to the parts that lost the most.
  [0, 1, 2].sort((a, b) => (exact[b] % 1) - (exact[a] % 1)).slice(0, 100 - coins[0] - coins[1] - coins[2]).forEach((i) => coins[i]++);
  const color = (n: number) => PARTS[n < coins[0] ? 0 : n < coins[0] + coins[1] ? 1 : 2].color;
  return (
    <div className="hundred">
      <svg viewBox="0 0 200 200" aria-hidden>
        {Array.from({ length: 100 }, (_, n) => <circle key={n} cx={10 + (n % 10) * 20} cy={10 + Math.floor(n / 10) * 20} r="7.6" fill={color(n)} />)}
      </svg>
      <ul>
        {PARTS.map((p, i) => (
          <li key={p.key}><i style={{ background: p.color }} /><b>₹{coins[i]}</b><span>{p.label}<small>{inr([income, workers, gst][i])}</small></span></li>
        ))}
      </ul>
    </div>
  );
}

/** Longest bar first. `show` is the number the bars compare. */
export function RankBars({ rows, show, side }: { rows: RankRow[]; show: 'amount' | 'jobs'; side: (r: RankRow) => string }) {
  const max = Math.max(...rows.map((r) => r[show]));
  return (
    <ol className="rank">
      {rows.map((r) => (
        <li key={r.name}>
          <span className="rank-name">{r.name}</span>
          <span className="rank-value"><b>{show === 'amount' ? inr(r.amount) : plural(r.jobs, 'job')}</b> <small>{side(r)}</small></span>
          <span className="rank-bar"><i style={{ width: `${(r[show] / max) * 100}%` }} /></span>
        </li>
      ))}
    </ol>
  );
}

const SLOTS = ['08:00', '09:00', '10:00', '11:00', '12:00', '13:00', '15:00', '16:00', '17:00']; // fixora-backend/app/services/slots.py
const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
/** Which days and times people book. The numbers are written in, so it is its own table. */
export function BusyTimes({ cells }: { cells: BusyCell[] }) {
  const times = [...new Set([...SLOTS, ...cells.map((c) => c.time)])].sort();
  const max = Math.max(...cells.map((c) => c.visits));
  return (
    <>
      <div className="scroll">
        <table className="busy">
          <thead><tr><td />{times.map((t) => <th key={t} scope="col">{clock(t)}</th>)}</tr></thead>
          <tbody>
            {DAYS.map((d, i) => (
              <tr key={d}>
                <th scope="row">{d}</th>
                {times.map((t) => {
                  const n = cells.find((c) => c.weekday === i && c.time === t)?.visits ?? 0;
                  const step = Math.ceil((n / max) * 5);
                  return <td key={t} className={`heat${step}`} title={`${d} at ${clock(t)}: ${plural(n, 'visit')}`}>{n || ''}</td>;
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="scale">Quiet{[1, 2, 3, 4, 5].map((s) => <i key={s} className={`heat${s}`} />)}Busy</div>
    </>
  );
}

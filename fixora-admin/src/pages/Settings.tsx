import { useState } from 'react';
import { Link, useBlocker } from 'react-router-dom';
import { useChange, useLoad } from '../api';
import { split } from '../bill';
import { PARTS } from '../charts';
import { inr, num, plural } from '../format';
import type { CatalogData, SettingsData, SettingsRules } from '../types';
import { Failed, Field, Loading, Modal } from '../ui';

type Key = keyof SettingsRules;
type Row = { key: Key; label: string; unit?: '₹' | '%'; min?: number; max: number; hint?: string; wide?: boolean };
/** The limits are also in fixora-backend/app/schemas/rules.py. */
const GROUPS: { title: string; note: string; rows: Row[] }[] = [
  { title: 'Every booking', note: 'These decide the bill, and who gets how much of it.', rows: [
    { key: 'visitFee', label: 'Visit fee', unit: '₹', min: 0, max: 999, hint: 'Added to every bill. Plus members don’t pay it.' },
    { key: 'gstPercent', label: 'GST', unit: '%', min: 0, max: 40, hint: 'Ask your accountant which rate is right for you.' },
    { key: 'platformFeePercent', label: 'Fixora’s share', unit: '%', min: 0, max: 60, hint: 'Of the price of the work. The worker gets the rest.' },
  ] },
  { title: 'Fixora Plus', note: 'Members pay once, then have no visit fee and a discount on every booking.', rows: [
    { key: 'plusPrice3m', label: 'Price for 3 months', unit: '₹', min: 10, max: 9999 },
    { key: 'plusPrice12m', label: 'Price for 12 months', unit: '₹', min: 10, max: 9999 },
    { key: 'plusPercent', label: 'Discount', unit: '%', min: 1, max: 50 },
    { key: 'plusMax', label: 'At most, on one booking', unit: '₹', min: 10, max: 5000 },
  ] },
  { title: 'Wallet rewards', note: 'Money Fixora puts in customers’ wallets. They can only spend it on Fixora.', rows: [
    { key: 'referralReward', label: 'Inviting a friend', unit: '₹', min: 10, max: 1000, hint: 'For both of them, after the friend’s first job.' },
    { key: 'onlineCashback', label: 'Paying online', unit: '₹', min: 0, max: 500, hint: 'After the job. 0 turns it off.' },
  ] },
  { title: 'On invoices', note: 'Customers can download an invoice after every job.', rows: [
    { key: 'companyName', label: 'Business name', max: 80 },
    { key: 'companyGstin', label: 'GST number (optional)', max: 15, hint: 'Leave it empty until you are registered.' },
    { key: 'companyAddress', label: 'Address (optional)', max: 200, wide: true },
  ] },
];
const ROWS = GROUPS.flatMap((g) => g.rows);
const shown = (r: Row, v: string | number) => (r.unit === '₹' ? inr(+v) : r.unit ? `${v}%` : v || 'nothing');

export function Settings() {
  const { data, error, retry } = useLoad<SettingsData>('/settings');
  const catalog = useLoad<CatalogData>('/catalog');
  if (!data || !catalog.data) return error || catalog.error ? <Failed error={(error ?? catalog.error)!} retry={() => (retry(), catalog.retry())} /> : <Loading />;
  return <Form key={JSON.stringify(data.rules)} data={data} catalog={catalog.data} />;
}

function Form({ data: { rules, recent }, catalog }: { data: SettingsData; catalog: CatalogData }) {
  const [f, setF] = useState(() => Object.fromEntries(ROWS.map((r) => [r.key, String(rules[r.key])])) as Record<Key, string>);
  const [asking, setAsking] = useState(false);
  const { run, busy } = useChange();
  const clean = (r: Row) => (r.key === 'companyGstin' ? f[r.key].replace(/\s/g, '').toUpperCase() : f[r.key].trim());
  const changed = ROWS.filter((r) => clean(r) !== String(rules[r.key]));
  const blocker = useBlocker(({ currentLocation: a, nextLocation: b }) => changed.length > 0 && !busy && a.pathname !== b.pathname);

  const wrong = (r: Row): string => {
    const v = clean(r);
    if (r.unit) return /^\d+$/.test(v) && +v >= r.min! && +v <= r.max ? '' : `A whole number from ${num(r.min!)} to ${num(r.max)}.`;
    if (r.key === 'companyName' && v.length < 2) return 'Write a name.';
    if (r.key === 'companyGstin' && v && !/^\d{2}[A-Z]{5}\d{4}[A-Z][0-9A-Z]Z[0-9A-Z]$/.test(v)) return 'A GST number has 15 letters and digits, like 09ABCDE1234F1Z5.';
    return '';
  };
  const bad = ROWS.some(wrong);
  /** What is typed, or the saved number while it isn't one. */
  const n = (key: 'visitFee' | 'gstPercent' | 'platformFeePercent') => (wrong(ROWS.find((r) => r.key === key)!) ? rules[key] : +f[key]);
  const next = { visitFee: n('visitFee'), gstPercent: n('gstPercent'), platformFeePercent: n('platformFeePercent') };

  const save = async () => {
    const body = Object.fromEntries(ROWS.map((r) => [r.key, r.unit ? +clean(r) : clean(r)]));
    if (!(await run('/settings', body, 'Saved. New bookings use this from now on.'))) setAsking(false);
  };

  return (
    <>
      <div className="page-head"><h1>Settings</h1><p>For new bookings. The ones already made keep their price and the worker’s pay.</p></div>
      <div className="settings">
        <div className="stack">
          {GROUPS.map((g) => (
            <section key={g.title} className="card">
              <header className="card-head"><div><h2>{g.title}</h2><p>{g.note}</p></div></header>
              <div className="fields">
                {g.rows.map((r) => (
                  <div key={r.key} className={r.wide ? 'wide' : ''}>
                    <Field label={r.label} hint={r.hint}>
                      <span className={r.unit ? 'amount' : ''} data-wrong={!!wrong(r)}>
                        {r.unit === '₹' && <i>₹</i>}
                        <input inputMode={r.unit ? 'numeric' : undefined} maxLength={r.unit ? 5 : r.max + 5} value={f[r.key]} aria-invalid={!!wrong(r)} onChange={(e) => setF({ ...f, [r.key]: e.target.value })} />
                        {r.unit === '%' && <i>%</i>}
                      </span>
                    </Field>
                    {wrong(r) && <p className="bad" role="alert">{wrong(r)}</p>}
                  </div>
                ))}
              </div>
              {g.title === 'Every booking' && next.gstPercent > 0 && !f.companyGstin.trim() && (
                <p className="note">You charge {next.gstPercent}% GST but there is no GST number below. Only a registered business may collect GST. Before real customers pay, ask your accountant, or set GST to 0.</p>
              )}
              {g.rows.some((r) => changed.includes(r) && /^(plus|referral)/.test(r.key)) && <p className="hint">Does the app’s home page mention this? <Link to="/home">Check its cards</Link> too: their words don’t change by themselves.</p>}
            </section>
          ))}
        </div>
        <Meaning now={rules} next={next} recent={recent} catalog={catalog} />
      </div>

      {changed.length > 0 && (
        <div className="savebar">
          <span>{plural(changed.length, 'change')} not saved</span>
          <button className="btn" onClick={() => setF(Object.fromEntries(ROWS.map((r) => [r.key, String(rules[r.key])])) as Record<Key, string>)}>Undo</button>
          <button className="btn main" disabled={bad} onClick={() => setAsking(true)}>Save…</button>
        </div>
      )}
      {asking && (
        <Modal title="Save these changes?" onClose={() => setAsking(false)}>
          <ul className="lines">{changed.map((r) => <li key={r.key}><span>{r.label}</span><span className="from-to"><s>{shown(r, rules[r.key])}</s> <b>{shown(r, clean(r))}</b></span></li>)}</ul>
          <p>Customers and workers get this from now on.</p>
          <footer><button className="btn" onClick={() => setAsking(false)}>Go back</button><button className="btn main" disabled={busy} onClick={save}>{busy ? 'Saving…' : 'Save'}</button></footer>
        </Modal>
      )}
      {blocker.state === 'blocked' && (
        <Modal title="Leave without saving?" onClose={() => blocker.reset()}>
          <p>What you changed here will be lost.</p>
          <footer><button className="btn" onClick={() => blocker.reset()}>Go back</button><button className="btn danger" onClick={() => blocker.proceed()}>Leave</button></footer>
        </Modal>
      )}
    </>
  );
}

type Fees = Pick<SettingsRules, 'visitFee' | 'gstPercent' | 'platformFeePercent'>;

/** One booking before and after, and what the last 30 days would have brought. */
function Meaning({ now, next, recent, catalog }: { now: Fees; next: Fees; recent: SettingsData['recent']; catalog: CatalogData }) {
  const services = catalog.services.filter((s) => !s.hidden);
  const [id, setId] = useState(() => [...services].sort((a, b) => b.jobs - a.jobs)[0]?.id ?? '');
  const service = services.find((s) => s.id === id) ?? services[0];
  if (!service) return null;
  const before = split(service.price, now);
  const after = split(service.price, next);
  const different = JSON.stringify(before) !== JSON.stringify(after);
  const more = (next.visitFee - now.visitFee) * recent.withVisitFee + Math.round(((next.platformFeePercent - now.platformFeePercent) * recent.itemTotal) / 100);
  const lines = [{ key: 'total', label: 'Customer pays', color: '' }, ...PARTS] as const;
  return (
    <section className="card meaning" aria-label="What it means">
      <header className="card-head"><div><h2>What it means</h2><p>For one booking, without an offer or Plus</p></div></header>
      <select aria-label="Service" value={service.id} onChange={(e) => setId(e.target.value)}>{services.map((s) => <option key={s.id} value={s.id}>{s.name}, {inr(s.price)}</option>)}</select>
      <table>
        <thead><tr><td /><th>Now</th>{different && <th>After</th>}</tr></thead>
        <tbody>{lines.map((l) => (
          <tr key={l.key}><th>{l.color && <i style={{ background: l.color }} />}{l.label}</th><td>{inr(before[l.key])}</td>{different && <td><b className={after[l.key] < 0 ? 'bad' : ''}>{inr(after[l.key])}</b></td>}</tr>
        ))}</tbody>
      </table>
      {recent.jobs > 0 && more !== 0 && (
        <p className={`note ${more > 0 ? 'gain' : ''}`}>On the {plural(recent.jobs, 'job')} finished in the last 30 days, Fixora would have earned about <b>{inr(Math.abs(more))} {more > 0 ? 'more' : 'less'}</b>, if as many people had booked.</p>
      )}
      {next.platformFeePercent > now.platformFeePercent && <p className="hint">Workers earn less on each new job. Tell them before you change this.</p>}
    </section>
  );
}

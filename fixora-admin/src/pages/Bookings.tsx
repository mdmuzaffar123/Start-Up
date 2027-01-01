import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useChange, useLoad } from '../api';
import { PARTS } from '../charts';
import { clock, dateDay, dateShort, inr, moment, phone } from '../format';
import type { BookingDetail, BookingRow, BookingStatus, Page, WorkerChoice } from '../types';
import { BookingBadge, Call, Confirm, DataTable, Facts, Failed, Loading, Modal, Pager, paidText, Rating, Search, Section, Tabs, To, useList, type Column } from '../ui';
import { Tickets } from './Support';

export const bookingColumns: Column<BookingRow>[] = [
  { head: 'Booking', cell: (b) => <><b>{b.service}{b.more > 0 && ` +${b.more}`}</b><small>{b.code}</small></> },
  { head: 'Visit', cell: (b) => <>{dateShort(b.date)}<small>{clock(b.time)}</small></>, short: true },
  { head: 'Customer', cell: (b) => <>{b.contactName}<small>{b.area}</small></>, extra: true },
  { head: 'Worker', cell: (b) => b.worker ?? '—', extra: true },
  { head: 'Status', cell: (b) => <BookingBadge status={b.status} /> },
  { head: 'Total', cell: (b) => <>{inr(b.total)}<small className={b.status === 'completed' && b.paymentStatus === 'due' ? 'alert' : ''}>{paidText(b.paymentStatus, b.status)}</small></>, right: true },
];

export function Bookings() {
  const { code } = useParams();
  const go = useNavigate();
  const list = useList({ q: '', show: 'all', page: '1' });
  const { data, error, loading, retry } = useLoad<Page<BookingRow>>(`/bookings?${list.query}`);
  return (
    <>
      <div className="page-head"><h1>Bookings</h1></div>
      <div className="filters">
        <Tabs list={list} name="show" label="Which bookings" options={[['all', 'All'], ['no_worker', 'Need a worker'], ['active', 'Coming up'], ['completed', 'Done'], ['unpaid', 'Not paid'], ['cancelled', 'Cancelled']]} />
        <Search list={list} label="Code, name, phone or area" />
      </div>
      <section className={`card flush${loading ? ' stale' : ''}`}>
        {error ? <Failed error={error} retry={retry} /> : !data ? <Loading /> : (
          <>
            <DataTable rows={data.rows} id={(b) => b.code} link={(b) => `/bookings/${b.code}${list.search}`} columns={bookingColumns} empty="No bookings match." />
            <Pager list={list} total={data.total} of="booking" />
          </>
        )}
      </section>
      {code && <BookingPanel key={code} code={code} onClose={() => go(`/bookings${list.search}`)} />}
    </>
  );
}

const STEPS: [BookingStatus, string][] = [
  ['confirmed', 'Booked'], ['assigned', 'Worker given'], ['on_the_way', 'Worker set off'], ['in_progress', 'Work started'], ['completed', 'Work finished'], ['cancelled', 'Cancelled'],
];

function BookingPanel({ code, onClose }: { code: string; onClose: () => void }) {
  const { data: b, error, retry } = useLoad<BookingDetail>(`/bookings/${encodeURIComponent(code)}`);
  const { run, busy } = useChange();
  const [asking, setAsking] = useState<'worker' | 'move' | 'cancel' | null>(null);
  const change = async (path: string, body: object, done: string) => (await run(`/bookings/${encodeURIComponent(code)}/${path}`, body, done)) && setAsking(null);
  const shares = b && b.income !== null && b.payout !== null && { income: b.income, workers: b.payout, gst: b.tax };
  const open = b?.status === 'confirmed' || b?.status === 'assigned';

  return (
    <Modal side title={b ? <>{b.code} <BookingBadge status={b.status} /></> : code} onClose={onClose}>
      {error && !b ? <Failed error={error} retry={retry} /> : !b ? <Loading /> : (
        <>
          {open && (
            <div className="actions">
              <button className="btn main" onClick={() => setAsking('worker')}>{b.workerId ? 'Change worker' : 'Give to a worker'}</button>
              <button className="btn" onClick={() => setAsking('move')}>Move</button>
              <button className="btn danger" onClick={() => setAsking('cancel')}>Cancel booking</button>
            </div>
          )}
          <Facts rows={[
            ['Visit', `${dateDay(b.date)} at ${clock(b.time)}`],
            ['Customer', <><To area="customers" to={`/customers/${b.customerId}`}>{b.contactName}</To> · <Call to={b.phone}>{phone(b.phone)}</Call></>],
            ['Address', <>{b.address}{b.lat !== null && <> · <a href={`https://www.google.com/maps/search/?api=1&query=${b.lat},${b.lng}`} target="_blank" rel="noreferrer">Map</a></>}</>],
            ['Worker', b.workerId ? <><To area="workers" to={`/workers/${b.workerId}`}>{b.worker}</To>{b.workerPhone && <> · <Call to={b.workerPhone}>{phone(b.workerPhone)}</Call></>}</> : 'Nobody yet'],
          ]} />

          <Section title="The bill">
            <table className="bill"><tbody>
              {b.items.map((i, n) => <tr key={n}><td>{i.name}{i.package && `, ${i.package}`}{i.qty > 1 && ` × ${i.qty}`}</td><td>{inr(i.price * i.qty)}</td></tr>)}
              <tr><td>Visit fee</td><td>{inr(b.visitFee)}</td></tr>
              {b.discount > 0 && <tr><td>Discount{b.coupon && <> (<To area="app" to={`/offers/${b.coupon}`}>{b.coupon}</To>)</>}</td><td>{inr(-b.discount)}</td></tr>}
              <tr><td>GST</td><td>{inr(b.tax)}</td></tr>
              <tr className="sum"><td>Customer pays <small>{paidText(b.paymentStatus, b.status)}</small></td><td>{inr(b.total)}</td></tr>
            </tbody></table>
          </Section>

          {b.status !== 'cancelled' && shares && (
            <Section title={b.status === 'completed' ? 'Who got what' : 'Who will get what'}>
              <div className="share" aria-hidden>{PARTS.map((p) => {
                const v = shares[p.key];
                return v > 0 && <i key={p.key} style={{ flexGrow: v, background: p.color }} />;
              })}</div>
              <ul className="shares">{PARTS.map((p) => <li key={p.key}><i style={{ background: p.color }} />{p.label}<b>{inr(shares[p.key])}</b></li>)}</ul>
              {b.tip > 0 && <p className="hint">The worker also got a tip of {inr(b.tip)}.</p>}
              {shares.income < 0 && <p className="hint">Fixora paid for the discount, so it loses money on this one.</p>}
            </Section>
          )}

          <Section title="What happened">
            <ol className="steps">{STEPS.filter(([s]) => b.history[s]).map(([s, text]) => <li key={s}><b>{text}</b><span>{moment(b.history[s])}</span></li>)}</ol>
          </Section>

          {b.rating && (
            <Section title="Review">
              <p><Rating value={b.rating} /> {b.review}</p>
              {b.reviewTags.length > 0 && <p className="hint">{b.reviewTags.join(' · ')}</p>}
            </Section>
          )}
          {b.payments.length > 0 && (
            <Section title="Online payments">
              <ul className="lines">{b.payments.map((p, i) => <li key={i}><span>{p.purpose === 'tip' ? 'Tip' : 'Booking'}, {{ paid: 'paid', refunded: 'refunded', refund_due: 'refund not sent yet' }[p.status] ?? p.status}<small>{moment(p.createdAt)}</small></span><b>{inr(p.amount)}</b></li>)}</ul>
            </Section>
          )}
          {b.tickets.length > 0 && <Section title="Messages about this booking"><Tickets rows={b.tickets} /></Section>}

          {asking === 'worker' && <PickWorker code={code} busy={busy} onPick={(w) => change('assign', { partnerId: w.userId }, `${w.name} has this job now`)} onClose={() => setAsking(null)} />}
          {asking === 'move' && <PickTime b={b} busy={busy} onPick={(date, time) => change('move', { date, time }, `Moved to ${dateDay(date)} at ${clock(time)}`)} onClose={() => setAsking(null)} />}
          {asking === 'cancel' && (
            <Confirm danger busy={busy} title={`Cancel ${b.code}?`} action="Cancel booking" onClose={() => setAsking(null)} onYes={() => change('cancel', {}, 'Booking cancelled')}
              text={`${b.contactName}${b.worker ? ` and ${b.worker}` : ''} will be told.${b.paymentStatus === 'paid' ? ` ${inr(b.total)} goes back to the customer.` : ''} This can't be undone.`} />
          )}
        </>
      )}
    </Modal>
  );
}

function PickWorker({ code, busy, onPick, onClose }: { code: string; busy: boolean; onPick: (w: WorkerChoice) => void; onClose: () => void }) {
  const { data, error, retry } = useLoad<WorkerChoice[]>(`/bookings/${encodeURIComponent(code)}/workers`);
  return (
    <Modal title="Give to a worker" onClose={onClose}>
      <p className="hint">Workers who can do this job. The best choice is at the top.</p>
      {error && !data ? <Failed error={error} retry={retry} /> : !data ? <Loading /> : !data.length ? <div className="state">No approved worker does this kind of work yet.</div> : (
        <ul className="choices">
          {data.map((w) => (
            <li key={w.userId}>
              <span><b>{w.name}</b><small>{[w.online ? 'Online' : 'Offline', w.km !== null && `${w.km} km away`, w.jobs ? `${w.jobs} jobs` : 'New', w.rating && `${w.rating} stars`].filter(Boolean).join(' · ')}</small></span>
              {w.busy ? <small>Has a job then</small> : <button className="btn" disabled={busy} onClick={() => onPick(w)}>Give job</button>}
            </li>
          ))}
        </ul>
      )}
    </Modal>
  );
}

function PickTime({ b, busy, onPick, onClose }: { b: BookingDetail; busy: boolean; onPick: (date: string, time: string) => void; onClose: () => void }) {
  const days = Object.keys(b.slots);
  const [day, setDay] = useState(days.includes(b.date) ? b.date : days[0]);
  const [time, setTime] = useState('');
  return (
    <Modal title="Move the visit" onClose={onClose}>
      <p className="hint">Now {dateDay(b.date)} at {clock(b.time)}.{b.worker && ` ${b.worker} will lose this job, and it goes back to the open list.`}</p>
      <div className="chips" role="group" aria-label="Day">{days.map((d) => <button key={d} aria-pressed={d === day} onClick={() => (setDay(d), setTime(''))}>{dateDay(d)}</button>)}</div>
      <div className="chips" role="group" aria-label="Time">
        {(b.slots[day] ?? []).map((t) => <button key={t} aria-pressed={t === time} disabled={day === b.date && t === b.time} onClick={() => setTime(t)}>{clock(t)}</button>)}
      </div>
      <footer>
        <button className="btn" onClick={onClose}>Go back</button>
        <button className="btn main" disabled={busy || !time} onClick={() => onPick(day, time)}>Move</button>
      </footer>
    </Modal>
  );
}

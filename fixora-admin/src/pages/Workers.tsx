import { useState, type FormEvent } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useCan } from '../access';
import { useChange, useLoad, useTradeNames } from '../api';
import { date, inr, momentDate, num, phone, plural } from '../format';
import type { Page, WorkerDetail, WorkerRow } from '../types';
import { Badge, Call, Confirm, DataTable, Facts, Failed, Loading, Modal, Pager, Rating, Search, Section, Tabs, useList, WorkerBadge } from '../ui';
import { bookingColumns } from './Bookings';

const owed = (w: WorkerRow) => w.owed ?? 0;
const money = (owed: number) => (owed < 0 ? `Pay them ${inr(-owed)}` : owed > 0 ? `They owe ${inr(owed)}` : 'Settled');

export function Workers() {
  const { id } = useParams();
  const go = useNavigate();
  const trades = useTradeNames();
  const pays = useCan()('money');
  const list = useList({ q: '', show: 'approved', sort: 'newest', page: '1' });
  const { data, error, loading, retry } = useLoad<Page<WorkerRow>>(`/workers?${list.query}`);
  return (
    <>
      <div className="page-head"><h1>Workers</h1></div>
      <div className="filters">
        <Tabs list={list} name="show" label="Which workers" options={[['approved', 'Approved'], ['pending', 'Waiting'], ...(pays ? [['to_pay', 'To pay'] as [string, string]] : []), ['rejected', 'Blocked'], ['all', 'All']]} />
        <label className="sort">Order
          <select value={list.get('sort')} onChange={(e) => list.set('sort', e.target.value)} disabled={list.get('show') === 'to_pay'}>
            <option value="newest">Newest</option><option value="jobs">Most jobs</option>{pays && <option value="earned">Earned most</option>}<option value="rating">Best rated</option>
          </select>
        </label>
        <Search list={list} label="Name, phone or PIN code" />
      </div>
      <section className={`card flush${loading ? ' stale' : ''}`}>
        {error ? <Failed error={error} retry={retry} /> : !data ? <Loading /> : (
          <>
            <DataTable rows={data.rows} id={(w) => w.userId} link={(w) => `/workers/${w.userId}${list.search}`} empty={list.get('show') === 'pending' ? 'Nobody is waiting for approval.' : 'No workers match.'} columns={[
              { head: 'Worker', cell: (w) => <><b>{w.name} {w.online && <Badge tone="good">Online</Badge>}</b><small>{phone(w.phone)}</small></> },
              { head: 'Work', cell: (w) => trades(w.trades), extra: true },
              { head: 'Status', cell: (w) => <WorkerBadge status={w.status} /> },
              { head: 'Rating', cell: (w) => <Rating value={w.rating} />, extra: true },
              { head: 'Jobs', cell: (w) => num(w.jobs), right: true, extra: true },
              ...(pays ? [{ head: 'Earned', cell: (w: WorkerRow) => <>{inr(w.earned ?? 0)}<small className={owed(w) < 0 ? 'alert' : ''}>{money(owed(w))}</small></>, right: true }] : []),
            ]} />
            <Pager list={list} total={data.total} of="worker" />
          </>
        )}
      </section>
      {id && <WorkerPanel key={id} id={id} onClose={() => go(`/workers${list.search}`)} />}
    </>
  );
}

function WorkerPanel({ id, onClose }: { id: string; onClose: () => void }) {
  const { data: w, error, retry } = useLoad<WorkerDetail>(`/workers/${encodeURIComponent(id)}`);
  const trades = useTradeNames();
  const can = useCan();
  const { run, busy } = useChange();
  const [asking, setAsking] = useState<'reject' | 'pay' | null>(null);
  const decide = async (what: 'approve' | 'reject', done: string) => (await run(`/partners/${id}/${what}`, {}, done)) && setAsking(null);
  return (
    <Modal side title={w ? <>{w.name} <WorkerBadge status={w.status} /></> : 'Worker'} onClose={onClose}>
      {error && !w ? <Failed error={error} retry={retry} /> : !w ? <Loading /> : (
        <>
          {(w.status !== 'approved' || owed(w) < 0) && (
            <div className="actions">
              {w.status !== 'approved' && <button className="btn main" disabled={busy} onClick={() => decide('approve', `${w.name} can take jobs now`)}>{w.status === 'pending' ? 'Approve' : 'Unblock'}</button>}
              {w.status === 'pending' && <button className="btn danger" onClick={() => setAsking('reject')}>Reject</button>}
              {owed(w) < 0 && <button className={`btn${w.status === 'approved' ? ' main' : ''}`} onClick={() => setAsking('pay')}>Pay {inr(-owed(w))}</button>}
            </div>
          )}
          <div className="numbers"><div><strong>{num(w.jobs)}</strong>jobs done</div>{w.earned !== null && <div><strong>{inr(w.earned)}</strong>earned</div>}<div><strong><Rating value={w.rating} /></strong>rating</div></div>
          <Facts rows={[
            ...(w.owed !== null ? [['Money', money(w.owed)] as [string, string]] : []),
            ['Phone', <Call to={w.phone}>{phone(w.phone)}</Call>],
            ['Work', trades(w.trades)],
            ['Experience', plural(w.experienceYears, 'year')],
            ['Works near', `PIN ${w.pincode}, up to ${w.travelKm} km`],
            ['Aadhaar', `Ends in ${w.aadhaarLast4}`],
            ['Bank details', w.hasBank ? 'Added' : 'Not added yet'],
            ['Training', `${plural(w.training, 'lesson')} done`],
            ['Joined', momentDate(w.joined)],
          ]} />
          {w.helpers.length > 0 && (
            <Section title="Helpers">
              <ul className="lines">{w.helpers.map((h) => (
                <li key={h.id}><span>{h.name} <WorkerBadge status={h.status} /><small>{phone(h.phone)}</small></span>
                  {h.status === 'pending' && <span className="actions"><button className="btn" disabled={busy} onClick={() => run(`/helpers/${h.id}/approve`, {}, `${h.name} approved`)}>Approve</button><button className="btn danger" disabled={busy} onClick={() => run(`/helpers/${h.id}/reject`, {}, `${h.name} rejected`)}>Reject</button></span>}
                </li>
              ))}</ul>
            </Section>
          )}
          <Section title="Jobs"><DataTable rows={w.jobsList} id={(b) => b.code} link={can('bookings') ? (b) => `/bookings/${b.code}` : undefined} columns={bookingColumns.filter((x) => x.head !== 'Customer' && x.head !== 'Worker')} empty="None yet." /></Section>
          {w.reviews.length > 0 && (
            <Section title="Reviews"><ul className="lines">{w.reviews.map((r) => <li key={r.code}><span><Rating value={r.rating} /> {r.review || r.tags.join(', ')}<small>{date(r.date)}</small></span></li>)}</ul></Section>
          )}
          {w.settlements.length > 0 && (
            <Section title="Payments between you"><ul className="lines">{w.settlements.map((s, i) => <li key={i}><span>{s.amount < 0 ? 'Fixora paid them' : 'They paid Fixora'}<small>{momentDate(s.createdAt)} · {s.note}</small></span><b>{inr(Math.abs(s.amount))}</b></li>)}</ul></Section>
          )}
          {w.status === 'approved' && <div className="actions end"><button className="btn danger" onClick={() => setAsking('reject')}>Block worker</button></div>}

          {asking === 'reject' && (
            <Confirm danger busy={busy} title={`${w.status === 'approved' ? 'Block' : 'Reject'} ${w.name}?`} action={w.status === 'approved' ? 'Block' : 'Reject'} onClose={() => setAsking(null)} onYes={() => decide('reject', `${w.name} can't take jobs now`)}
              text={w.status === 'approved' ? "They can't take new jobs. Jobs they already have go back to the open list, and those customers are told. You can unblock them later." : 'They will be told to contact support. You can approve them later.'} />
          )}
          {asking === 'pay' && <Pay w={w} busy={busy} onClose={() => setAsking(null)} onPay={async (amount, reference) => (await run(`/partners/${id}/paid`, { amount, reference }, `Saved: ${inr(amount)} paid to ${w.name}`)) && setAsking(null)} />}
        </>
      )}
    </Modal>
  );
}

function Pay({ w, busy, onPay, onClose }: { w: WorkerDetail; busy: boolean; onPay: (amount: number, reference: string) => void; onClose: () => void }) {
  const [amount, setAmount] = useState(String(-owed(w)));
  const [reference, setReference] = useState('');
  const submit = (e: FormEvent) => (e.preventDefault(), onPay(+amount, reference.trim()));
  return (
    <Modal title={`Pay ${w.name}`} onClose={onClose}>
      <form onSubmit={submit}>
        <p>1. Send the money from your bank or UPI app to:</p>
        <p className="pay-to">{w.payTo || 'They have not added bank details yet. Call them to ask.'}</p>
        <p>2. Then save it here, so both of you have a record. This page doesn’t send money.</p>
        <label>Amount in ₹<input type="number" min="1" max={-owed(w)} step="1" required value={amount} onChange={(e) => setAmount(e.target.value)} /></label>
        <label>Reference number from your bank app<input required minLength={4} maxLength={50} value={reference} onChange={(e) => setReference(e.target.value)} autoComplete="off" /></label>
        <footer>
          <button type="button" className="btn" onClick={onClose}>Go back</button>
          <button className="btn main" disabled={busy}>I sent it, save</button>
        </footer>
      </form>
    </Modal>
  );
}

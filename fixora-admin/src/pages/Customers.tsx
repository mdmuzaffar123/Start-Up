import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useCan } from '../access';
import { useChange, useLoad } from '../api';
import { date, inr, momentDate, num, phone } from '../format';
import type { CustomerDetail, CustomerRow, Page } from '../types';
import { Badge, Call, Confirm, DataTable, Facts, Failed, Loading, Modal, Pager, Rating, Search, Section, Tabs, useList } from '../ui';
import { bookingColumns } from './Bookings';
import { Tickets } from './Support';

const name = (c: CustomerRow) => c.name || 'No name yet';

export function Customers() {
  const { id } = useParams();
  const go = useNavigate();
  const list = useList({ q: '', sort: 'newest', page: '1' });
  const { data, error, loading, retry } = useLoad<Page<CustomerRow>>(`/customers?${list.query}`);
  return (
    <>
      <div className="page-head"><h1>Customers</h1></div>
      <div className="filters">
        <Tabs list={list} name="sort" label="Order" options={[['newest', 'Newest'], ['spent', 'Spent most'], ['bookings', 'Booked most']]} />
        <Search list={list} label="Name, phone or email" />
      </div>
      <section className={`card flush${loading ? ' stale' : ''}`}>
        {error ? <Failed error={error} retry={retry} /> : !data ? <Loading /> : (
          <>
            <DataTable rows={data.rows} id={(c) => c.id} link={(c) => `/customers/${c.id}${list.search}`} empty="No customers match." columns={[
              { head: 'Customer', cell: (c) => <><b>{name(c)} {c.isPlus && <Badge tone="info">Plus</Badge>} {c.blocked && <Badge tone="bad">Blocked</Badge>}</b><small>{phone(c.phone) || c.email}</small></> },
              { head: 'Joined', cell: (c) => momentDate(c.joined), extra: true },
              { head: 'Last visit', cell: (c) => (c.lastVisit ? date(c.lastVisit) : '—'), extra: true },
              { head: 'Bookings', cell: (c) => num(c.bookings), right: true },
              { head: 'Spent', cell: (c) => inr(c.spent), right: true },
            ]} />
            <Pager list={list} total={data.total} of="customer" />
          </>
        )}
      </section>
      {id && <CustomerPanel key={id} id={id} onClose={() => go(`/customers${list.search}`)} />}
    </>
  );
}

function CustomerPanel({ id, onClose }: { id: string; onClose: () => void }) {
  const { data: c, error, retry } = useLoad<CustomerDetail>(`/customers/${encodeURIComponent(id)}`);
  const can = useCan();
  const { run, busy } = useChange();
  const [asking, setAsking] = useState(false);
  return (
    <Modal side title={c ? <>{name(c)} {c.blocked && <Badge tone="bad">Blocked</Badge>}</> : 'Customer'} onClose={onClose}>
      {error && !c ? <Failed error={error} retry={retry} /> : !c ? <Loading /> : (
        <>
          <div className="numbers"><div><strong>{num(c.bookings)}</strong>bookings</div><div><strong>{inr(c.spent)}</strong>spent</div><div><strong>{inr(c.wallet)}</strong>in wallet</div></div>
          <Facts rows={[
            ['Phone', c.phone ? <Call to={c.phone}>{phone(c.phone)}</Call> : '—'],
            ['Email', c.email || '—'],
            ['Joined', momentDate(c.joined)],
            ['Opened the app', c.lastOpened ? date(c.lastOpened) : 'Not since counting began'],
            ['Fixora Plus', c.isPlus && c.plusUntil ? `Until ${momentDate(c.plusUntil)}` : 'No'],
            ['Friends invited', num(c.invited)],
            ['Rating from workers', <Rating value={c.rating} />],
            ['Addresses', c.addresses.length ? c.addresses.map((a, i) => <div key={i}>{a}</div>) : '—'],
          ]} />
          <Section title="Bookings"><DataTable rows={c.jobs} id={(b) => b.code} link={can('bookings') ? (b) => `/bookings/${b.code}` : undefined} columns={bookingColumns.filter((x) => x.head !== 'Customer' && x.head !== 'Worker')} empty="None yet." /></Section>
          {c.walletHistory.length > 0 && (
            <Section title="Wallet"><ul className="lines">{c.walletHistory.map((w, i) => <li key={i}><span>{w.label}<small>{momentDate(w.createdAt)}</small></span><b>{w.amount > 0 && '+'}{inr(w.amount)}</b></li>)}</ul></Section>
          )}
          {c.tickets.length > 0 && <Section title="Messages"><Tickets rows={c.tickets} /></Section>}
          <div className="actions end">
            {c.alsoWorker ? <p className="hint">They also work with Fixora. To block them, use the Workers page.</p>
              : c.blocked ? <button className="btn" disabled={busy} onClick={() => run(`/customers/${c.id}/unblock`, {}, `${name(c)} can log in again`)}>Unblock</button>
              : <button className="btn danger" onClick={() => setAsking(true)}>Block customer</button>}
          </div>
          {asking && (
            <Confirm danger busy={busy} title={`Block ${name(c)}?`} text="They will be logged out and can't log in again. Bookings they already made stay as they are. You can unblock them later." action="Block"
              onClose={() => setAsking(false)} onYes={async () => (await run(`/customers/${c.id}/block`, {}, `${name(c)} is blocked`)) && setAsking(false)} />
          )}
        </>
      )}
    </Modal>
  );
}

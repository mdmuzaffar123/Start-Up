import { useState, type FormEvent } from 'react';
import { useChange, useLoad } from '../api';
import { inr, moment, phone } from '../format';
import type { Support, Ticket } from '../types';
import { Badge, Call, Failed, Loading, To } from '../ui';

export function SupportPage() {
  const { data, error, retry } = useLoad<Support>('/support');
  const { run, busy } = useChange();
  const open = data?.tickets.filter((t) => t.status === 'open') ?? [];
  const answered = data?.tickets.filter((t) => t.status !== 'open') ?? [];
  return (
    <>
      <div className="page-head"><h1>Support</h1></div>
      {error && !data ? <Failed error={error} retry={retry} /> : !data ? <Loading /> : (
        <div className="stack">
          {data.refunds.length > 0 && (
            <section className="card">
              <header className="card-head"><div><h2>Refunds not sent</h2><p>The payment company didn’t accept these. Try again, or send them from its website.</p></div></header>
              <ul className="lines">{data.refunds.map((r) => <li key={r.ref}><span>{inr(r.amount)}<small>{r.providerPayment ?? r.ref}</small></span><button className="btn" disabled={busy} onClick={() => run(`/refunds/${encodeURIComponent(r.ref)}/retry`, {}, 'Tried again')}>Try again</button></li>)}</ul>
            </section>
          )}
          {data.helpers.length > 0 && (
            <section className="card">
              <header className="card-head"><div><h2>Helpers to check</h2><p>People workers want to bring to jobs. Check who they are before approving.</p></div></header>
              <ul className="lines">{data.helpers.map((h) => (
                <li key={h.id}>
                  <span>{h.name}<small><Call to={h.phone}>{phone(h.phone)}</Call> · works with <To area="workers" to={`/workers/${h.partnerId}`}>{h.worksWith}</To></small></span>
                  <span className="actions"><button className="btn" disabled={busy} onClick={() => run(`/helpers/${h.id}/approve`, {}, `${h.name} approved`)}>Approve</button><button className="btn danger" disabled={busy} onClick={() => run(`/helpers/${h.id}/reject`, {}, `${h.name} rejected`)}>Reject</button></span>
                </li>
              ))}</ul>
            </section>
          )}
          <section className="card">
            <header className="card-head"><div><h2>Messages to answer</h2></div></header>
            {open.length ? <ul className="tickets">{open.map((t) => <li key={t.id}><From t={t} /><TicketText t={t} /><Reply id={t.id} name={t.name} /></li>)}</ul> : <div className="state">All messages are answered.</div>}
          </section>
          {answered.length > 0 && (
            <section className="card">
              <header className="card-head"><div><h2>Answered</h2></div></header>
              <ul className="tickets">{answered.map((t) => <li key={t.id}><From t={t} /><TicketText t={t} /></li>)}</ul>
            </section>
          )}
        </div>
      )}
    </>
  );
}

const From = ({ t }: { t: Support['tickets'][number] }) => (
  <p className="from">
    <To area={t.fromWorker ? 'workers' : 'customers'} to={`/${t.fromWorker ? 'workers' : 'customers'}/${t.userId}`}>{t.name || 'No name'}</To> {t.fromWorker && <Badge tone="info">Worker</Badge>}
    <small><Call to={t.phone}>{phone(t.phone)}</Call>{t.bookingCode && <> · about <To area="bookings" to={`/bookings/${t.bookingCode}`}>{t.bookingCode}</To></>}</small>
  </p>
);

const TicketText = ({ t }: { t: Ticket }) => (
  <>
    <p><b>{t.topic}</b> <small>{moment(t.createdAt)}</small></p>
    <p className="said">{t.message}</p>
    {t.reply && <p className="said ours"><small>Your answer</small>{t.reply}</p>}
  </>
);

/** Shown inside a booking or a customer. Answering happens on the Support page. */
export const Tickets = ({ rows }: { rows: Ticket[] }) => (
  <ul className="tickets">{rows.map((t) => <li key={t.id}><TicketText t={t} />{t.status === 'open' && <To area="support" to="/support">Answer it on the Support page</To>}</li>)}</ul>
);

function Reply({ id, name }: { id: number; name: string }) {
  const { run, busy } = useChange();
  const [text, setText] = useState('');
  const send = (e: FormEvent) => (e.preventDefault(), run(`/tickets/${id}/reply`, { reply: text.trim() }, 'Answer sent'));
  return (
    <form className="reply" onSubmit={send}>
      <textarea aria-label={`Answer ${name}`} placeholder="Write your answer. They see it in the app." rows={2} minLength={2} maxLength={2000} required value={text} onChange={(e) => setText(e.target.value)} />
      <button className="btn main" disabled={busy || text.trim().length < 2}>Send answer</button>
    </form>
  );
}

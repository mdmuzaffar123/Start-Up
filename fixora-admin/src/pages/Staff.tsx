import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { AREAS } from '../access';
import { useChange, useLoad } from '../api';
import { moment, momentDate, phone, plural } from '../format';
import type { StaffRow, Team } from '../types';
import { Badge, Call, Confirm, DataTable, Facts, Failed, Field, Loading, Modal, Section } from '../ui';

/** Common jobs, so nobody has to think about every tick. */
const JOBS: [string, string[]][] = [
  ['Answers customers', ['bookings', 'customers', 'support']],
  ['Looks after workers', ['bookings', 'workers', 'support']],
  ['Does the accounts', ['workers', 'money']],
  ['Updates the app', ['app']],
  ['Manager', AREAS.map(([id]) => id)],
];
const order = (areas: string[]) => AREAS.map(([id]) => id as string).filter((id) => areas.includes(id));
const same = (a: string[], b: string[]) => order(a).join() === order(b).join();

export function StaffPage() {
  const { id } = useParams();
  const go = useNavigate();
  const { data, error, retry } = useLoad<Team>('/staff');
  const close = () => go('/staff');
  const open = data?.staff.find((s) => String(s.id) === id);
  return (
    <>
      <div className="page-head">
        <h1>Staff</h1><p>People who help you run Fixora, and what each of them may open</p>
        <div className="actions head-actions"><Link className="btn main" to="/staff/new">Add a person</Link></div>
      </div>
      {error && !data ? <Failed error={error} retry={retry} /> : !data ? <Loading /> : (
        <div className="stack">
          <section className="card flush">
            {data.staff.length ? (
              <DataTable rows={data.staff} id={(s) => s.id} link={(s) => `/staff/${s.id}`} empty="" columns={[
                { head: 'Person', cell: (s) => <><b className={s.off ? 'quiet' : ''}>{s.name} {s.off && <Badge tone="quiet">Turned off</Badge>}</b><small>{phone(s.phone)}</small></> },
                { head: 'May open', cell: (s) => <span className="tags wrap">{same(s.areas, JOBS.at(-1)![1]) ? <Badge tone="info">Everything except staff and settings</Badge> : AREAS.filter(([a]) => s.areas.includes(a)).map(([a, label]) => <Badge key={a} tone={s.off ? 'quiet' : 'info'}>{label}</Badge>)}</span> },
                { head: 'Last change', cell: (s) => (s.lastChange ? moment(s.lastChange) : s.userId ? 'None yet' : 'Not logged in yet'), extra: true },
              ]} />
            ) : <div className="state"><p>Only you can log in now. Add someone who answers customers, looks after workers or does the accounts.</p></div>}
          </section>
          <section className="card">
            <header className="card-head"><div><h2>Owners</h2><p>They can open everything, and only they see Staff, Settings and Activity. To change them, edit ADMIN_PHONES and ADMIN_EMAILS in the backend’s settings.</p></div></header>
            <ul className="lines">{data.owners.map((o) => <li key={o.contact}><span>{o.name || 'Owner'}<small>{phone(o.contact)}</small></span></li>)}</ul>
          </section>
        </div>
      )}
      {id === 'new' && <StaffForm key="new" onClose={close} />}
      {open && <StaffForm key={open.id} person={open} onClose={close} />}
    </>
  );
}

function StaffForm({ person, onClose }: { person?: StaffRow; onClose: () => void }) {
  const [start] = useState(() => ({ name: person?.name ?? '', phone: '', areas: order(person?.areas ?? []) }));
  const [f, setF] = useState(start);
  const [problem, setProblem] = useState('');
  const [asking, setAsking] = useState<'leave' | 'off' | null>(null);
  const { run, busy } = useChange();
  const set = (part: Partial<typeof f>) => (setProblem(''), setF({ ...f, ...part }));
  const dirty = JSON.stringify(f) !== JSON.stringify(start);
  const digits = f.phone.replace(/\D/g, '').slice(-10);

  async function save(e: FormEvent) {
    e.preventDefault();
    const name = f.name.trim();
    if (name.length < 2) return setProblem('Write their name.');
    if (!person && !/^[6-9]\d{9}$/.test(digits)) return setProblem('Check the mobile number. It has 10 digits.');
    if (!f.areas.length) return setProblem('Choose at least one thing they may open.');
    const body = { name, areas: f.areas };
    if (await run(person ? `/staff/${person.id}` : '/staff', person ? body : { ...body, phone: `+91${digits}` }, person ? `${name} saved` : `${name} can log in now`)) onClose();
  }
  const flip = async (to: 'on' | 'off') => (await run(`/staff/${person!.id}/${to}`, {}, to === 'on' ? `${person!.name} can log in again` : `${person!.name} can’t use this website any more`)) && setAsking(null);

  return (
    <Modal side title={person ? <>{person.name} {person.off && <Badge tone="quiet">Turned off</Badge>}</> : 'Add a person'} onClose={() => (dirty ? setAsking('leave') : onClose())}>
      {person && (
        <Facts rows={[
          ['Logs in with', <Call to={person.phone}>{phone(person.phone)}</Call>],
          ['Added', momentDate(person.createdAt)],
          ['Changes made', person.changes ? <Link to={`/activity?who=${person.userId}`}>{plural(person.changes, 'change')}, see them all</Link> : 'None yet'],
        ]} />
      )}
      <form className="editor" onSubmit={save} noValidate>
        <Field label="Name"><input value={f.name} maxLength={80} autoComplete="off" onChange={(e) => set({ name: e.target.value })} placeholder="Sunita Rao" /></Field>
        {!person && <Field label="Mobile number" hint="They log in with this number and a code, like in the app. It can’t be changed later."><input inputMode="numeric" autoComplete="off" value={f.phone} maxLength={16} onChange={(e) => set({ phone: e.target.value })} placeholder="98765 43210" /></Field>}
        <Section title="What they may open">
          <div className="chips" role="group" aria-label="Their job">{JOBS.map(([job, areas]) => <button key={job} type="button" aria-pressed={same(f.areas, areas)} onClick={() => set({ areas: order(areas) })}>{job}</button>)}</div>
          {AREAS.map(([id, label, what]) => (
            <label key={id} className="check"><input type="checkbox" checked={f.areas.includes(id)} onChange={(e) => set({ areas: order(e.target.checked ? [...f.areas, id] : f.areas.filter((a) => a !== id)) })} /><span>{label}<small>{what}</small></span></label>
          ))}
          <p className="hint">{f.areas.includes('money') ? 'Settings, Staff and Activity stay yours only.' : 'They see customers’ bills, but not what Fixora or a worker earns. Settings, Staff and Activity stay yours only.'}</p>
        </Section>
        {problem && <p className="error" role="alert">{problem}</p>}
        <footer className="stick">
          {person && (person.off
            ? <button type="button" className="btn" disabled={busy || dirty} onClick={() => flip('on')}>Turn on</button>
            : <button type="button" className="btn danger" disabled={busy || dirty} onClick={() => setAsking('off')}>Turn off</button>)}
          <button className="btn main" disabled={busy || (!!person && !dirty)}>{busy ? 'Saving…' : person ? 'Save' : 'Add person'}</button>
        </footer>
      </form>
      {asking === 'leave' && <Confirm danger busy={false} title="Leave without saving?" text="What you changed here will be lost." action="Leave" onClose={() => setAsking(null)} onYes={onClose} />}
      {asking === 'off' && <Confirm danger busy={busy} title={`Turn off ${person!.name}’s login?`} text="This website stops working for them at once. What they did stays in Activity, and you can turn it on again at any time. Their Fixora app account keeps working." action="Turn off" onClose={() => setAsking(null)} onYes={() => flip('off')} />}
    </Modal>
  );
}

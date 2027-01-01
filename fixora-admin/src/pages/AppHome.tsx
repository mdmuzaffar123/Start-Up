import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useChange, useLoad } from '../api';
import { num, plural } from '../format';
import { nameOf, NAMES, rowServices, season, SectionView, whyOff, type World } from '../phone';
import type { AdminOffer, AdminSection, BigCard, CatalogData, HomeCard } from '../types';
import { Badge, Failed, Icon, Loading } from '../ui';
import { SectionForm } from './SectionForm';

const FIXED = ['greeting', 'cards'];

/** How many of its cards customers don't see now. */
const offCards = (s: AdminSection, w: World) =>
  (s.content.slides ?? []).filter((x) => whyOff(x.link, w, x)).length +
  (s.content.cards ?? []).filter((x) => whyOff(s.kind === 'big' ? `/service/${(x as BigCard).service}` : (x as HomeCard).link, w)).length;

function about(s: AdminSection, w: World) {
  if (s.kind === 'greeting') return s.content.own && !whyOff('/services', w, s.content.own) ? `Your own: ${s.content.own.line1} ${s.content.own.line2}` : `Follows the season: ${season().name}`;
  if (NAMES[s.kind] && s.kind !== 'cards') return NAMES[s.kind][1];
  if (s.kind === 'again') return 'Services this customer had before';
  if (s.kind === 'popular') return `${plural(rowServices(s, w).length, 'service')} marked popular`;
  if (s.kind === 'services') {
    const c = w.catalog.categories.find((x) => x.slug === s.content.category);
    return `${plural(rowServices(s, w).length, 'service')}${c ? `, everything in ${c.label}` : ''}`;
  }
  return plural((s.content.slides ?? s.content.cards ?? []).length, 'card');
}

export function AppHome() {
  const { id } = useParams();
  const go = useNavigate();
  const home = useLoad<AdminSection[]>('/home');
  const catalog = useLoad<CatalogData>('/catalog');
  const offers = useLoad<AdminOffer[]>('/offers');
  const { run, busy } = useChange();
  const [order, setOrder] = useState<string[] | null>(null);
  const [phone, setPhone] = useState(false); // on small screens, instead of the list

  if (!home.data || !catalog.data || !offers.data) {
    const error = home.error ?? catalog.error ?? offers.error;
    return error ? <Failed error={error} retry={() => (home.retry(), catalog.retry(), offers.retry())} /> : <Loading />;
  }
  const world = { catalog: catalog.data, offers: offers.data };
  const fixed = home.data.filter((s) => FIXED.includes(s.kind));
  const free = home.data.filter((s) => !FIXED.includes(s.kind));
  const now = free.map((s) => s.id);
  const rows = order ? order.flatMap((i) => free.find((s) => s.id === i) ?? []) : free;
  const moved = !!order && order.join() !== now.join();
  const move = (i: number, by: number) => {
    const next = [...(order ?? now)];
    [next[i], next[i + by]] = [next[i + by], next[i]];
    setOrder(next);
  };
  const open = home.data.find((s) => s.id === id);
  const shown = [...fixed, ...rows].filter((s) => !s.hidden);

  const row = (s: AdminSection, i: number) => {
    const off = offCards(s, world);
    return (
      <li key={s.id} className={s.hidden ? 'off' : ''}>
        <div>
          <h2><Link to={`/home/${s.id}`}>{nameOf(s)}</Link> {s.hidden && <Badge tone="quiet">Hidden</Badge>}</h2>
          <p>{about(s, world)}{off > 0 && <b className="warn"> · {num(off)} not showing now</b>}</p>
        </div>
        {i >= 0 && (
          <span>
            <button className="icon" disabled={i === 0} onClick={() => move(i, -1)} aria-label={`Move ${nameOf(s)} up`}><Icon name="up" /></button>
            <button className="icon" disabled={i === rows.length - 1} onClick={() => move(i, 1)} aria-label={`Move ${nameOf(s)} down`}><Icon name="down" /></button>
          </span>
        )}
      </li>
    );
  };

  return (
    <>
      <div className="page-head">
        <h1>App home page</h1>
        <p>What customers see first</p>
        <div className="actions head-actions">
          <button className="btn phone-only" onClick={() => setPhone(!phone)}>{phone ? 'Show the list' : 'See the phone'}</button>
          <Link className="btn main" to="/home/add">Add a row of services</Link>
        </div>
      </div>
      <div className={`home-page${phone ? ' show-handset' : ''}`}>
        <div className="parts">
          <ul className="card flush">{fixed.map((s) => row(s, -1))}{rows.map(row)}</ul>
          <p className="hint">Customers see a change the next time they open the app. Cards for hidden services and ended offers leave by themselves.</p>
        </div>
        <div className="handset" aria-label="The app’s home page now">
          <div className="p-screen">
            <div className="p-head">
              {shown.filter((s) => FIXED.includes(s.kind)).map((s) => <Link key={s.id} to={`/home/${s.id}`} aria-label={`Edit ${nameOf(s)}`}><SectionView s={s} world={world} /></Link>)}
            </div>
            {shown.filter((s) => !FIXED.includes(s.kind)).map((s) => {
              const view = SectionView({ s, world });
              return view ? <Link key={s.id} to={`/home/${s.id}`} aria-label={`Edit ${nameOf(s)}`}>{view}</Link> : null;
            })}
          </div>
        </div>
      </div>
      {moved && (
        <div className="savebar" role="region" aria-label="Save changes">
          <span>Order changed</span>
          <button className="btn" onClick={() => setOrder(null)}>Cancel</button>
          <button className="btn main" disabled={busy} onClick={async () => (await run('/home/order', { ids: order }, 'New order saved')) && setOrder(null)}>Save</button>
        </div>
      )}
      {(open || id === 'add') && <SectionForm key={id} section={open} world={world} onClose={() => go('/home')} />}
    </>
  );
}

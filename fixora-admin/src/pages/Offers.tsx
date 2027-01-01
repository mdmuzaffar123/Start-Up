import { Link, useNavigate, useParams } from 'react-router-dom';
import { useCan } from '../access';
import { useLoad } from '../api';
import { dateShort, inr, num, plural } from '../format';
import type { AdminOffer, CatalogData } from '../types';
import { Badge, Failed, Loading, Tabs, useList } from '../ui';
import { OfferForm } from './OfferForm';

export const STATE: Record<AdminOffer['state'], [string, 'good' | 'info' | 'quiet']> = {
  running: ['Running', 'good'],
  planned: ['Starts later', 'info'],
  paused: ['Turned off', 'quiet'],
  ended: ['Ended', 'quiet'],
  used_up: ['Used up', 'quiet'],
};
const TABS: [string, string][] = [['all', 'All'], ['running', 'Running'], ['planned', 'Starting later'], ['over', 'Off or ended']];

export const StateBadge = ({ state }: { state: AdminOffer['state'] }) => <Badge tone={STATE[state][1]}>{STATE[state][0]}</Badge>;

function when(o: AdminOffer) {
  if (o.startsOn && o.endsOn) return `${dateShort(o.startsOn)} to ${dateShort(o.endsOn)}`;
  return o.startsOn ? `From ${dateShort(o.startsOn)}` : o.endsOn ? `Until ${dateShort(o.endsOn)}` : 'No end date';
}

export function Offers() {
  const { code } = useParams();
  const go = useNavigate();
  const can = useCan();
  const list = useList({ show: 'all' });
  const { data, error, retry } = useLoad<AdminOffer[]>('/offers');
  const catalog = useLoad<CatalogData>('/catalog');

  if (!data || !catalog.data) return error || catalog.error ? <Failed error={(error ?? catalog.error)!} retry={() => (retry(), catalog.retry())} /> : <Loading />;
  const show = list.get('show');
  const rows = data.filter((o) => show === 'all' || o.state === show || (show === 'over' && !['running', 'planned'].includes(o.state)));
  const sum = (k: 'jobs' | 'given' | 'income') => data.reduce((n, o) => n + (o[k] ?? 0), 0);
  const close = () => go(`/offers${list.search}`);
  const open = data.find((o) => o.code === code);

  return (
    <>
      <div className="page-head">
        <h1>Offers</h1>
        <p>{num(data.filter((o) => o.state === 'running').length)} running now</p>
        <div className="actions head-actions"><Link className="btn main" to={`/offers/new${list.search}`}>Add offer</Link></div>
      </div>
      {can('money') && sum('jobs') > 0 && (
        <p className="say">
          Offers were used on <b>{plural(sum('jobs'), 'finished job')}</b>. Fixora gave <b>{inr(sum('given'))}</b> off and still earned <b>{inr(sum('income'))}</b> on them. Workers always get their full share.
        </p>
      )}
      <div className="filters"><Tabs list={list} name="show" label="Which offers" options={TABS} /></div>
      {!rows.length && <div className="card state">No offers here.</div>}
      <div className="offers">
        {rows.map((o) => (
          <article key={o.code} className={`ticket ${o.state}`}>
            <div className="stub">
              <p><StateBadge state={o.state} />{!o.listed && <Badge tone="warn">Secret code</Badge>}</p>
              <h2><Link to={`/offers/${o.code}${list.search}`}>{o.title}</Link></h2>
              <code>{o.code}</code>
              <small>{[o.detail.split(' · until')[0].replace(/^Until .*/, ''), when(o)].filter(Boolean).join(' · ')}</small>
            </div>
            <dl>
              <div><dt>Used</dt><dd>{num(o.uses)}{o.totalUses && <small> of {num(o.totalUses)}</small>}</dd></div>
              {o.given !== null && <div><dt>Given off</dt><dd>{inr(o.given)}</dd></div>}
              {o.income !== null && <div><dt>Fixora earned</dt><dd className={o.income < 0 ? 'bad' : ''}>{inr(o.income)}</dd></div>}
            </dl>
          </article>
        ))}
      </div>
      {code === 'new' && <OfferForm key="new" data={catalog.data} onClose={close} />}
      {open && <OfferForm key={open.code} offer={open} data={catalog.data} onClose={close} />}
    </>
  );
}

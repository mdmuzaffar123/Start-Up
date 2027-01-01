import { useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useChange, useLoad } from '../api';
import { inr, num, plural } from '../format';
import { CATEGORY_PHOTO, Photo } from '../photo';
import type { AdminCategory, AdminService, CatalogData } from '../types';
import { Badge, Failed, Icon, Loading, Search, Tabs, useList } from '../ui';
import { CategoryForm } from './CategoryForm';
import { ServiceForm } from './ServiceForm';

type Order = { categories: string[]; services: Record<string, string[]> };

const swap = (list: string[], i: number, by: 1 | -1) => {
  const next = [...list];
  [next[i], next[i + by]] = [next[i + by], next[i]];
  return next;
};
const same = (a: string[], b: string[]) => a.join() === b.join();

export function Services() {
  const { data, error, retry } = useLoad<CatalogData>('/catalog');
  return (
    <>
      {error && !data ? <Failed error={error} retry={retry} /> : !data ? <Loading /> : <Catalog data={data} />}
    </>
  );
}

function Catalog({ data }: { data: CatalogData }) {
  const { id, slug } = useParams();
  const [search] = useSearchParams();
  const go = useNavigate();
  const list = useList({ q: '', show: 'all' });
  const { run, busy } = useChange();
  const [prices, setPrices] = useState<Record<string, string> | null>(null); // while editing prices
  const [order, setOrder] = useState<Order | null>(null); // while arranging
  const [percent, setPercent] = useState('');

  const { categories, services } = data;
  const inCategory = (c: AdminCategory) => services.filter((s) => s.categorySlug === c.slug);
  const now: Order = { categories: categories.map((c) => c.slug), services: Object.fromEntries(categories.map((c) => [c.slug, inCategory(c).map((s) => s.id)])) };

  const q = list.get('q').trim().toLowerCase();
  const show = list.get('show');
  const off = (s: AdminService) => s.hidden || !!categories.find((c) => c.slug === s.categorySlug)?.hidden;
  const wanted = (s: AdminService, c: AdminCategory) =>
    (show === 'all' || (show === 'hidden') === off(s)) && (!q || `${s.name} ${s.meta} ${c.label}`.toLowerCase().includes(q));
  const filtering = !!q || show !== 'all';

  const shown = order
    ? order.categories.map((sl) => { const c = categories.find((x) => x.slug === sl)!; return { c, rows: (order.services[sl] ?? []).map((i) => services.find((s) => s.id === i)!) }; })
    : categories.map((c) => ({ c, rows: inCategory(c).filter((s) => wanted(s, c)) })).filter(({ c, rows }) => rows.length || (!filtering || (show === 'hidden' && c.hidden && !q)));

  // --- Prices
  const typed = Object.entries(prices ?? {}).map(([i, text]) => ({ s: services.find((x) => x.id === i)!, price: Number(text), text }));
  const changed = typed.filter(({ s, price, text }) => text.trim() !== '' && price !== s.price);
  const wrong = typed.some(({ price }) => !Number.isInteger(price) || price < 1 || price > 500000);
  const byPercent = () => {
    const p = Number(percent);
    if (!p || p <= -100) return;
    setPrices((old) => ({ ...old, ...Object.fromEntries(shown.flatMap(({ rows }) => rows).filter((s) => !s.packages.length).map((s) => [s.id, String(Math.max(1, Math.round(s.price * (1 + p / 100))))])) }));
  };
  const savePrices = async () => (await run('/catalog/prices', { prices: Object.fromEntries(changed.map(({ s, price }) => [s.id, price])) }, `${plural(changed.length, 'price')} changed`)) && setPrices(null);

  // --- Order
  const moved = !!order && (!same(order.categories, now.categories) || now.categories.some((c) => !same(order.services[c] ?? [], now.services[c])));
  const saveOrder = async () => {
    if (!order) return;
    if (!same(order.categories, now.categories) && !(await run('/catalog/order/categories', { ids: order.categories }, 'New order saved'))) return;
    if (now.categories.some((c) => !same(order.services[c], now.services[c])) && !(await run('/catalog/order/services', { ids: order.categories.flatMap((c) => order.services[c]) }, 'New order saved'))) return;
    setOrder(null);
  };

  const close = () => {
    const kept = new URLSearchParams(search);
    kept.delete('in');
    go(`/services${kept.size ? `?${kept}` : ''}`);
  };
  const service = services.find((s) => s.id === id);
  const category = categories.find((c) => c.slug === slug);
  const live = services.filter((s) => !off(s)).length;

  return (
    <>
      <div className="page-head">
        <h1>Services</h1>
        <p>{plural(live, 'service')} on the app{live < services.length && `, ${num(services.length - live)} hidden`}</p>
        {!prices && !order && (
          <div className="actions head-actions">
            <button className="btn" onClick={() => (setPercent(''), setPrices({}))}>Edit prices</button>
            <button className="btn" onClick={() => (list.set('show', 'all'), setOrder(now))}>Change order</button>
            <Link className="btn" to={`/services/category/new${list.search}`}>Add category</Link>
            <Link className="btn main" to={`/services/new${list.search}`}>Add service</Link>
          </div>
        )}
      </div>

      {order ? (
        <p className="say">Use the arrows to move things. Customers see them in this order. The first 7 categories show on the app’s home page.</p>
      ) : (
        <div className="filters">
          <Tabs list={list} name="show" label="Which services" options={[['all', 'All'], ['live', 'On the app'], ['hidden', 'Hidden']]} />
          <Search list={list} label="Service or category" />
        </div>
      )}
      {prices && (
        <div className="card raise">
          <label htmlFor="percent">Change every price below by</label>
          <span className="percent"><input id="percent" type="number" step="any" placeholder="10" value={percent} onChange={(e) => setPercent(e.target.value)} />%</span>
          <button className="btn" disabled={!Number(percent) || Number(percent) <= -100} onClick={byPercent}>Fill in</button>
          <p className="hint">Use −10 to lower them. You can still change each one before saving. Bookings already made keep their price.</p>
        </div>
      )}

      {!shown.length && <div className="card state">Nothing matches.</div>}
      {shown.map(({ c, rows }, at) => (
        <section key={c.slug} className={`shelf${c.hidden ? ' off' : ''}`}>
          <header>
            <Photo of={{ ...c, own: CATEGORY_PHOTO[c.slug] }} className="thumb" />
            <div>
              <h2>{c.label} {c.hidden && <Badge tone="quiet">Hidden</Badge>}</h2>
              <p>{plural(inCategory(c).length, 'service')} · {c.workers ? `${plural(c.workers, 'worker')} can do this` : <b className="warn">No approved worker does this yet</b>}</p>
            </div>
            <div className="actions">
              {order ? (
                <>
                  <button className="icon" disabled={at === 0} onClick={() => setOrder({ ...order, categories: swap(order.categories, at, -1) })} aria-label={`Move ${c.label} up`}><Icon name="up" /></button>
                  <button className="icon" disabled={at === shown.length - 1} onClick={() => setOrder({ ...order, categories: swap(order.categories, at, 1) })} aria-label={`Move ${c.label} down`}><Icon name="down" /></button>
                </>
              ) : !prices && (
                <>
                  <Link className="small" to={`/services/category/${c.slug}${list.search}`} aria-label={`Edit the category ${c.label}`}>Edit category</Link>
                  <Link className="small" to={`/services/new?in=${c.slug}`} aria-label={`Add a service to ${c.label}`}>Add service</Link>
                </>
              )}
            </div>
          </header>
          {!rows.length && <p className="hint empty">No services here yet, so customers see an empty page.</p>}
          <div className="services">
            {rows.map((s, i) => (
              <article key={s.id} className={s.hidden ? 'off' : ''}>
                <Photo of={{ ...s, icon: c.icon, tint: c.tint, own: s.id }} />
                <div className="about">
                  <h3>{prices || order ? s.name : <Link to={`/services/${s.id}${list.search}`}>{s.name}</Link>}</h3>
                  <p>{s.durationLabel} · {s.jobs ? plural(s.jobs, 'job') : 'no jobs yet'}{!!s.rating && ` · ${s.rating.toFixed(1)} ★`}</p>
                  {prices && !s.packages.length ? (
                    <label className="price-edit">₹<input type="number" min="1" step="1" aria-label={`Price of ${s.name}`} value={prices[s.id] ?? String(s.price)} onChange={(e) => setPrices({ ...prices, [s.id]: e.target.value })} />
                      {changed.some((x) => x.s.id === s.id) && <small>was {inr(s.price)}</small>}
                    </label>
                  ) : (
                    <p className="price"><b>{s.packages.length > 0 && 'From '}{inr(s.price)}</b>{s.strike && <s>{inr(s.strike)}</s>}{prices && <small>Open it to change its packages</small>}</p>
                  )}
                  {(s.hidden || s.popular) && <p className="tags">{s.hidden && <Badge tone="quiet">Hidden</Badge>}{s.popular && <Badge tone="info">Popular</Badge>}</p>}
                  {order && (
                    <div className="arrows">
                      <button className="icon" disabled={i === 0} aria-label={`Move ${s.name} earlier`} onClick={() => setOrder({ ...order, services: { ...order.services, [c.slug]: swap(order.services[c.slug], i, -1) } })}><Icon name="left" /></button>
                      <span>{i + 1}</span>
                      <button className="icon" disabled={i === rows.length - 1} aria-label={`Move ${s.name} later`} onClick={() => setOrder({ ...order, services: { ...order.services, [c.slug]: swap(order.services[c.slug], i, 1) } })}><Icon name="right" /></button>
                    </div>
                  )}
                </div>
              </article>
            ))}
          </div>
        </section>
      ))}

      {(prices || order) && (
        <div className="savebar" role="region" aria-label="Save changes">
          <span>{prices ? (wrong ? 'Prices must be whole rupees, from 1 to 5,00,000.' : changed.length ? `${plural(changed.length, 'price')} changed` : 'Type a new price on any service') : moved ? 'Order changed' : 'Nothing moved yet'}</span>
          <button className="btn" onClick={() => (setPrices(null), setOrder(null))}>Cancel</button>
          <button className="btn main" disabled={busy || (prices ? wrong || !changed.length : !moved)} onClick={prices ? savePrices : saveOrder}>Save</button>
        </div>
      )}

      {id === 'new' && <ServiceForm key="new" data={data} category={search.get('in')} onClose={close} />}
      {service && <ServiceForm key={service.id} data={data} service={service} category={null} onClose={close} />}
      {slug === 'new' && <CategoryForm key="new" onClose={close} />}
      {category && <CategoryForm key={category.slug} category={category} onClose={close} />}
    </>
  );
}

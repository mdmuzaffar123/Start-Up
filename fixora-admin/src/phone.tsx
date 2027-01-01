/** The app's home page in small, drawn from what is on the admin website. The real one is fixora-app/app/(tabs)/index.tsx. */
import type { ReactNode } from 'react';
import { photoUrl } from './api';
import { inr, todayIst } from './format';
import { CATEGORY_PHOTO, Photo } from './photo';
import type { AdminOffer, AdminSection, AdminService, BigCard, CatalogData, Greeting, HomeCard, Slide } from './types';

export type World = { catalog: CatalogData; offers: AdminOffer[] };

export const COLORS: Record<string, { label: string; bg: string; dark?: boolean }> = {
  green: { label: 'Green', bg: '#06584C', dark: true }, black: { label: 'Black', bg: '#121614', dark: true }, sky: { label: 'Sky', bg: '#DDEBEE' }, pink: { label: 'Pink', bg: '#F7E3E6' },
  peach: { label: 'Peach', bg: '#FBEEE3' }, sand: { label: 'Sand', bg: '#F2EDE4' }, lilac: { label: 'Lilac', bg: '#EDEDF7' },
};
export const SCENES: Record<Greeting['scene'], string> = { fireworks: 'Fireworks', lamps: 'Lamps', sun: 'Sun', rain: 'Rain' };
export const PAGES: [string, string][] = [['/services', 'All services'], ['/(tabs)/plus', 'Fixora Plus'], ['/refer', 'Refer a friend'], ['/gift-cards', 'Gift cards']];

/** Parts without a title of their own. */
export const NAMES: Record<string, [name: string, what: string]> = {
  greeting: ['Greeting', 'The big words at the very top'],
  cards: ['Photos at the top', 'Small photos under the greeting'],
  categories: ['Categories', 'The first 7, and “All services”'],
  ac: ['AC card', 'The big photo with cool air'],
};
export const nameOf = (s: AdminSection) => NAMES[s.kind]?.[0] ?? s.title;

/** The greeting the app picks by itself. The same as occasionFor() in fixora-app/src/data/home.ts. */
export function season(day = todayIst()): Omit<Greeting, 'startsOn' | 'endsOn'> & { name: string } {
  const d = +day.slice(5).replace('-', '');
  if (d >= 1220 || d <= 110) return { name: 'New Year', line1: 'NEW', line2: 'YEAR', note: 'REFRESH', scene: 'fireworks' };
  if (d >= 1001 && d <= 1115) return { name: 'Festive season', line1: 'FESTIVE', line2: 'GLOW', note: 'GET HOME READY', scene: 'lamps' };
  if (d >= 401 && d <= 630) return { name: 'Summer', line1: 'SUMMER', line2: 'COOL', note: 'AC CHECK TIME', scene: 'sun' };
  if (d >= 701 && d <= 930) return { name: 'Monsoon', line1: 'MONSOON', line2: 'READY', note: 'NO LEAKS, NO DAMP', scene: 'rain' };
  return { name: 'the rest of the year', line1: 'HOME', line2: 'REFRESH', note: 'MADE EASY', scene: 'fireworks' };
}

const target = (link: string, { catalog }: World) => {
  const [, kind, id] = link.split('/');
  const service = kind === 'service' ? catalog.services.find((s) => s.id === id) : undefined;
  const category = catalog.categories.find((c) => c.slug === (kind === 'category' ? id : service?.categorySlug));
  return { service, category, page: PAGES.find((p) => p[0] === link)?.[1] };
};
export const linkName = (link: string, w: World) => {
  const t = target(link, w);
  return t.page ?? t.service?.name ?? t.category?.label ?? '';
};
const offered = (s: AdminService, w: World) => !s.hidden && !w.catalog.categories.find((c) => c.slug === s.categorySlug)?.hidden;

/** Why customers don't see a card now, or null. The server decides the same in app/services/home.py. */
export function whyOff(link: string, w: World, card: Partial<Slide> = {}): string | null {
  const t = target(link, w);
  if (t.service ? !offered(t.service, w) : t.category?.hidden) return `${t.service?.name ?? t.category?.label} is hidden`;
  const today = todayIst();
  if (card.startsOn && card.startsOn > today) return 'Starts later';
  if (card.endsOn && card.endsOn < today) return 'Ended';
  if (card.coupon && w.offers.find((o) => o.code === card.coupon)?.state !== 'running') return `${card.coupon} isn’t running`;
  return null;
}

/** A card's photo: its own, or the one of what it opens. */
export function CardPhoto({ photo, link, world }: { photo: string | null; link: string; world: World }) {
  if (photo) return <div className="photo"><img src={photo.startsWith('/') ? photoUrl(photo) : `/photos/${photo}.jpg`} alt="" /></div>;
  const { service, category } = target(link, world);
  const of = service ?? category;
  if (!of || !category) return <div className="photo none">No photo</div>;
  return <Photo of={{ image: of.image, builtIn: of.builtIn, icon: category.icon, tint: category.tint, own: service?.id ?? CATEGORY_PHOTO[category.slug] }} />;
}
/** Nothing to show without choosing a photo. */
export function needsPhoto(link: string, w: World) {
  const { service, category } = target(link, w);
  const of = service ?? category;
  return !of || !(of.image || of.builtIn);
}

/** The services a row shows now, in the app's order. */
export function rowServices(s: Pick<AdminSection, 'kind' | 'content'>, w: World): AdminService[] {
  const live = w.catalog.services.filter((x) => offered(x, w));
  if (s.kind === 'popular') return live.filter((x) => x.popular);
  const { category, ids = [] } = s.content;
  return category ? live.filter((x) => x.categorySlug === category) : ids.flatMap((id) => live.find((x) => x.id === id) ?? []);
}

const Title = ({ s }: { s: AdminSection }) => <div className="p-title"><b>{s.title || 'Title'}</b>{s.note && <span>{s.note}</span>}</div>;
const services = (w: World, list: AdminService[], look?: string) => (
  <div className="p-row">
    {list.map((x) => (
      <div key={x.id} className={look === 'tiles' ? 'p-tile' : 'p-service'}>
        <CardPhoto photo={null} link={`/service/${x.id}`} world={w} />
        <b>{x.name}</b>{look !== 'tiles' && <span>{inr(x.price)}</span>}
      </div>
    ))}
  </div>
);

/** One part of the page. Shows cards that are off only when asked to, or nothing if nothing is left. */
export function SectionView({ s, world: w, all }: { s: AdminSection; world: World; all?: boolean }): ReactNode {
  const c = s.content;
  switch (s.kind) {
    case 'greeting': {
      const on = c.own && !whyOff('/services', w, c.own);
      return <Banner {...(c.own && (on || all) ? c.own : season())} />;
    }
    case 'cards': {
      const cards = (c.cards as HomeCard[]).filter((x) => all || !whyOff(x.link, w));
      return cards.length > 0 && <div className="p-row p-top">{cards.map((x, i) => <div key={i} className="p-tile"><CardPhoto photo={x.photo} link={x.link} world={w} /><b>{x.label || 'Name'}</b></div>)}</div>;
    }
    case 'categories':
      return (
        <div className="p-grid">
          {w.catalog.categories.filter((x) => !x.hidden).slice(0, 7).map((x) => <div key={x.slug}><CardPhoto photo={null} link={`/category/${x.slug}`} world={w} /><span>{x.label}</span></div>)}
          <div><div className="photo p-all"><i /><i /><i /><i /></div><span>All services</span></div>
        </div>
      );
    case 'slides': {
      const slides = c.slides!.filter((x) => all || !whyOff(x.link, w, x));
      return slides.length > 0 && <><Title s={s} /><div className="p-row">{slides.map((x, i) => <SlideView key={i} x={x} w={w} />)}</div></>;
    }
    case 'big': {
      const cards = (c.cards as BigCard[]).filter((x) => all || !whyOff(`/service/${x.service}`, w));
      return cards.length > 0 && (
        <><Title s={s} /><div className="p-row">{cards.map((x, i) => {
          const of = w.catalog.services.find((y) => y.id === x.service);
          return <div key={i} className="p-big"><CardPhoto photo={x.photo} link={`/service/${x.service}`} world={w} /><div className="p-note"><b>{x.title || 'Title'}</b>{x.note && <span>{x.note}</span>}</div><p><b>{of?.name}</b><span>From {inr(of?.price ?? 0)}{x.detail && ` · ${x.detail}`}</span></p></div>;
        })}</div></>
      );
    }
    case 'popular':
    case 'services': {
      const list = rowServices(s, w);
      return list.length > 0 && <><Title s={s} />{services(w, list, c.look)}</>;
    }
    case 'again':
      return <><Title s={s} /><p className="p-only">Only for customers who booked before</p></>;
    case 'ac': {
      const ac = w.catalog.services.find((x) => x.id === 'ac-service');
      return !!ac && offered(ac, w) && <div className="p-ac"><CardPhoto photo={null} link="/service/ac-service" world={w} /><p><b>Cool air. Clean air.</b><span>{ac.name} · {inr(ac.price)}</span></p></div>;
    }
    default:
      return null;
  }
}

function SlideView({ x, w }: { x: Slide; w: World }) {
  const { bg, dark } = COLORS[x.color];
  return (
    <div className={`p-slide${dark ? ' dark' : ''}`} style={{ background: bg }}>
      <div><span>{x.eyebrow}</span><b>{x.title || 'Title'}</b>{x.note && <small>{x.note}</small>}<em>{x.cta || 'Open'}</em></div>
      <CardPhoto photo={x.photo} link={x.link} world={w} />
    </div>
  );
}

function Banner({ line1, line2, note, scene }: Pick<Greeting, 'line1' | 'line2' | 'note' | 'scene'>) {
  const big = (t: string) => <b style={{ fontSize: t.length > 5 ? 29 : 35 }}>{t || '…'}</b>;
  return (
    <div className="p-banner">
      <svg viewBox="0 0 280 150" aria-hidden>
        {scene === 'fireworks' && [[40, 40, 20, '#FF7A3D'], [240, 32, 24, '#FFC48A'], [228, 92, 14, '#9FE3CF'], [30, 96, 13, '#FFC48A']].map(([x, y, r, c]) => (
          <g key={`${x}`} stroke={c as string} strokeWidth="2.4" strokeLinecap="round">{Array.from({ length: 12 }, (_, i) => { const a = (i * Math.PI) / 6, [q, t] = [Math.cos(a), Math.sin(a)], n = +r * (i % 2 ? 1 : 0.75); return <path key={i} d={`M${+x + q * n * 0.6} ${+y + t * n * 0.6}L${+x + q * n} ${+y + t * n}`} />; })}</g>
        ))}
        {scene === 'lamps' && Array.from({ length: 11 }, (_, i) => <rect key={i} x={4 + i * 26.4} y={4 + Math.sin((i / 10) * Math.PI * 2) ** 2 * 14} width="8" height="11" rx="4" fill={i % 3 ? '#FFC48A' : '#FF7A3D'} opacity={i % 2 ? 1 : 0.6} />)}
        {scene === 'sun' && <><circle cx="236" cy="44" r="34" fill="#FFC48A" opacity="0.25" /><circle cx="236" cy="44" r="23" fill="#FFC48A" /></>}
        {scene === 'rain' && Array.from({ length: 26 }, (_, i) => <path key={i} d={`M${(i * 61) % 280} ${(i * 47) % 140}v11`} stroke="#9FE3CF" strokeWidth="1.4" opacity="0.5" />)}
      </svg>
      {big(line1)}{big(line2)}<em>{note || '…'}</em>
    </div>
  );
}

import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { toast, uploadPhoto, useChange } from '../api';
import { PhotoPicker } from '../photo';
import { CardPhoto, COLORS, linkName, nameOf, needsPhoto, PAGES, rowServices, SCENES, season, SectionView, whyOff, type World } from '../phone';
import type { AdminSection, BigCard, Greeting, HomeCard, HomeContent, Slide } from '../types';
import { Badge, Choice, Confirm, Field, Icon, Modal, Section } from '../ui';

// Photos that come with the app. The server knows the same ones (AppPhoto in fixora-backend/app/schemas/home.py).
const APP_PHOTOS = [
  'team', 'couple', 'string-lights', 'cleaner', 'deep-2bhk', 'bathroom', 'kitchen', 'sofa', 'ac-service', 'washing-machine', 'fridge', 'plumber', 'tap-leak', 'bath-fitting', 'drain-block', 'switch-socket',
  'fan-install', 'light-install', 'carpenter', 'furniture-assembly', 'drill-hang', 'wood-polish', 'room-painting', 'wall-touchup', 'waterproofing', 'general-pest', 'mosquito', 'facial', 'blow-dry', 'manicure',
  'party-makeup', 'mens-grooming', 'massage', 'tall-painting', 'tall-bathroom', 'tall-wood',
];
const FRESH: AdminSection = { id: '', kind: 'services', title: '', note: '', content: { look: 'shelf', category: null, ids: [] }, hidden: false };
const TITLED = ['slides', 'big', 'services', 'popular', 'again'];
const ABOUT: Record<string, ReactNode> = {
  categories: <>This always shows. Change the photos, names and order on the <Link to="/services">Services page</Link>.</>,
  ac: <>It shows the service “AC service & gas refill” with its price. Hide it if you don’t want the big card, for example in winter.</>,
  popular: <>It shows the services marked “Popular”. Open a service on the <Link to="/services">Services page</Link> to mark it.</>,
  again: <>Each customer sees the services they had before. New customers don’t see this row.</>,
};

export function SectionForm({ section, world, onClose }: { section?: AdminSection; world: World; onClose: () => void }) {
  const [start] = useState(() => section ?? FRESH);
  const [s, setS] = useState(start);
  const [problem, setProblem] = useState('');
  const [leaving, setLeaving] = useState(false);
  const { run, busy } = useChange();
  const set = (part: Partial<AdminSection>) => (setProblem(''), setS((old) => ({ ...old, ...part })));
  const put = (part: Partial<HomeContent>) => set({ content: { ...s.content, ...part } });
  const same = (a: AdminSection) => JSON.stringify([a.title, a.note, a.content]);
  const dirty = same(s) !== same(start);
  const c = s.content;

  function check(): string {
    if (TITLED.includes(s.kind) && s.title.trim().length < 2) return 'Give it a title.';
    if (c.own && (!c.own.line1.trim() || !c.own.line2.trim() || !c.own.note.trim())) return 'Fill in both big words and the small line.';
    if (c.own && ![c.own.line1, c.own.line2, c.own.note].every((t) => /^[A-Za-z0-9 &!',.%-]+$/.test(t))) return 'The greeting can only have English letters and numbers.';
    if (s.kind === 'services' && !c.category && !c.ids?.length) return 'Choose at least one service.';
    const cards = [...(c.slides ?? []), ...(c.cards ?? [])];
    if ((c.slides || c.cards) && !cards.length) return 'Add at least one card, or hide this part instead.';
    for (const x of cards as (HomeCard & Slide & BigCard)[]) {
      const name = x.label ?? x.title;
      if (name.trim().length < 2) return 'Every card needs a name or title.';
      if (x.cta !== undefined && x.cta.trim().length < 2) return `Write what the button of “${name}” says.`;
      if (!x.photo && needsPhoto(x.link ?? `/service/${x.service}`, world)) return `Choose a photo for “${name}”.`;
      if (x.startsOn && x.endsOn && x.endsOn < x.startsOn) return `“${name}” ends before it starts.`;
    }
    if (c.own?.startsOn && c.own.endsOn && c.own.endsOn < c.own.startsOn) return 'It ends before it starts.';
    return '';
  }
  async function save(e: FormEvent) {
    e.preventDefault();
    const wrong = check();
    if (wrong) return setProblem(wrong);
    if (await run(section ? `/home/sections/${section.id}` : '/home/sections', { title: s.title.trim(), note: s.note.trim(), content: c }, section ? `${nameOf(s)} saved` : `${s.title} is at the end of the home page`)) onClose();
  }

  const canHide = section && !['greeting', 'categories'].includes(s.kind);
  return (
    <Modal side title={section ? <>{nameOf(section)} {section.hidden && <Badge tone="quiet">Hidden</Badge>}</> : 'Add a row of services'} onClose={() => (dirty ? setLeaving(true) : onClose())}>
      <form className="editor" onSubmit={save} noValidate>
        <div className={`p-screen p-alone p-of-${s.kind}${['greeting', 'cards'].includes(s.kind) ? ' p-head' : ''}`} aria-label="How it looks in the app"><SectionView s={s} world={world} all /></div>
        {ABOUT[s.kind] && <p>{ABOUT[s.kind]}</p>}
        {TITLED.includes(s.kind) && (
          <div className="pair">
            <Field label="Title"><input value={s.title} maxLength={40} onChange={(e) => set({ title: e.target.value })} placeholder="Ready for the wedding season" /></Field>
            <Field label="Small line (optional)"><input value={s.note} maxLength={80} onChange={(e) => set({ note: e.target.value })} /></Field>
          </div>
        )}
        {s.kind === 'greeting' && <GreetingFields own={c.own ?? null} onChange={(own) => put({ own })} />}
        {s.kind === 'services' && <RowFields s={s} world={world} put={put} />}

        {s.kind === 'cards' && (
          <Items<HomeCard> list={c.cards as HomeCard[]} most={10} onChange={(cards) => put({ cards })} blank={{ label: '', photo: null, link: '/services' }} world={world}
            name={(x) => x.label} link={(x) => x.link}
            form={(x, edit) => (
              <>
                <div className="pair">
                  <Field label="Name"><input value={x.label} maxLength={30} onChange={(e) => edit({ label: e.target.value })} /></Field>
                  <Opens value={x.link} world={world} onChange={(link) => edit({ link })} />
                </div>
                <CardPhotoFields photo={x.photo} link={x.link} world={world} onChange={(photo) => edit({ photo })} />
              </>
            )} />
        )}
        {s.kind === 'big' && (
          <Items<BigCard> list={c.cards as BigCard[]} most={6} onChange={(cards) => put({ cards })} blank={{ title: '', note: '', detail: '', photo: null, service: world.catalog.services[0].id }} world={world}
            name={(x) => x.title} link={(x) => `/service/${x.service}`}
            form={(x, edit) => (
              <>
                <div className="pair">
                  <Field label="Title"><input value={x.title} maxLength={24} onChange={(e) => edit({ title: e.target.value })} placeholder="Fresh walls" /></Field>
                  <Field label="Service"><select value={x.service} onChange={(e) => edit({ service: e.target.value })}>{world.catalog.services.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}</select></Field>
                  <Field label="Small line (optional)"><input value={x.note} maxLength={40} onChange={(e) => edit({ note: e.target.value })} /></Field>
                  <Field label="Next to the price (optional)"><input value={x.detail} maxLength={24} onChange={(e) => edit({ detail: e.target.value })} placeholder="Done in a day" /></Field>
                </div>
                <CardPhotoFields photo={x.photo} link={`/service/${x.service}`} world={world} onChange={(photo) => edit({ photo })} />
              </>
            )} />
        )}
        {s.kind === 'slides' && (
          <Items<Slide> list={c.slides!} most={8} onChange={(slides) => put({ slides })} world={world}
            blank={{ eyebrow: '', title: '', note: '', cta: 'Book now', photo: null, color: 'sky', link: '/services', coupon: null, startsOn: null, endsOn: null }}
            name={(x) => x.title} link={(x) => x.link}
            form={(x, edit) => (
              <>
                <Field label="Title"><input value={x.title} maxLength={40} onChange={(e) => edit({ title: e.target.value })} placeholder="Get ready for Diwali" /></Field>
                <div className="pair">
                  <Field label="Above it (optional)"><input value={x.eyebrow} maxLength={24} onChange={(e) => edit({ eyebrow: e.target.value })} /></Field>
                  <Field label="Below it (optional)"><input value={x.note} maxLength={40} onChange={(e) => edit({ note: e.target.value })} /></Field>
                  <Opens value={x.link} world={world} onChange={(link) => edit({ link })} />
                  <Field label="Button"><input value={x.cta} maxLength={12} onChange={(e) => edit({ cta: e.target.value })} /></Field>
                </div>
                <fieldset className="choose colors"><legend>Colour</legend>
                  {Object.entries(COLORS).map(([n, t]) => <button key={n} type="button" aria-label={t.label} title={t.label} aria-pressed={x.color === n} style={{ background: t.bg }} onClick={() => edit({ color: n })} />)}
                </fieldset>
                <CardPhotoFields photo={x.photo} link={x.link} world={world} onChange={(photo) => edit({ photo })} />
                <Field label="For an offer (optional)" hint="The card shows only while the offer runs. Tapping it also puts the offer in the cart.">
                  <select value={x.coupon ?? ''} onChange={(e) => edit({ coupon: e.target.value || null })}>
                    <option value="">No offer</option>
                    {world.offers.filter((o) => o.listed || o.code === x.coupon).map((o) => <option key={o.code} value={o.code}>{o.code}: {o.title}</option>)}
                  </select>
                </Field>
                <Dates of={x} onChange={edit} />
              </>
            )} />
        )}

        {problem && <p className="error" role="alert">{problem}</p>}
        <footer className="stick">
          {canHide && (
            <button type="button" className={`btn${section.hidden ? '' : ' danger'}`} disabled={busy || dirty} title={dirty ? 'Save or undo your changes first' : ''}
              onClick={() => run(`/home/sections/${section.id}/${section.hidden ? 'show' : 'hide'}`, {}, `${nameOf(section)} is ${section.hidden ? 'on the home page again' : 'hidden'}`)}>
              {section.hidden ? 'Show on the home page' : 'Hide from the home page'}
            </button>
          )}
          {s.kind !== 'categories' && s.kind !== 'ac' && <button className="btn main" disabled={busy || (!!section && !dirty)}>{busy ? 'Saving…' : section ? 'Save' : 'Add to the home page'}</button>}
        </footer>
      </form>
      {leaving && <Confirm danger busy={false} title="Leave without saving?" text="What you changed here will be lost." action="Leave" onClose={() => setLeaving(false)} onYes={onClose} />}
    </Modal>
  );
}

// --- Parts of the form

function Dates({ of, onChange }: { of: { startsOn: string | null; endsOn: string | null }; onChange: (d: { startsOn?: string | null; endsOn?: string | null }) => void }) {
  return (
    <div className="pair">
      <Field label="First day (optional)"><input type="date" value={of.startsOn ?? ''} onChange={(e) => onChange({ startsOn: e.target.value || null })} /></Field>
      <Field label="Last day (optional)"><input type="date" value={of.endsOn ?? ''} onChange={(e) => onChange({ endsOn: e.target.value || null })} /></Field>
    </div>
  );
}

function Opens({ value, world, onChange }: { value: string; world: World; onChange: (link: string) => void }) {
  const { categories, services } = world.catalog;
  return (
    <Field label="Opens">
      <select value={value} onChange={(e) => onChange(e.target.value)}>
        <optgroup label="Pages">{PAGES.map(([link, name]) => <option key={link} value={link}>{name}</option>)}</optgroup>
        <optgroup label="Categories">{categories.map((c) => <option key={c.slug} value={`/category/${c.slug}`}>{c.label}</option>)}</optgroup>
        <optgroup label="Services">{services.map((s) => <option key={s.id} value={`/service/${s.id}`}>{s.name}</option>)}</optgroup>
      </select>
    </Field>
  );
}

function CardPhotoFields({ photo, link, world, onChange }: { photo: string | null; link: string; world: World; onChange: (photo: string | null) => void }) {
  const [open, setOpen] = useState(false);
  const [sending, setSending] = useState(false);
  const take = async (blob: Blob) => {
    setSending(true);
    try {
      onChange(await uploadPhoto(blob));
    } catch (e) {
      toast.set({ text: (e as Error).message, bad: true });
    }
    setSending(false);
  };
  return (
    <div className="card-photo">
      <CardPhoto photo={photo} link={link} world={world} />
      <div>
        <PhotoPicker onPick={({ blob }) => take(blob)} />
        {sending && <p className="hint" role="status">Uploading…</p>}
        <button type="button" className="link" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? 'Close the app’s photos' : 'Choose from the app’s photos'}</button>
        {photo && !needsPhoto(link, world) && <button type="button" className="link" onClick={() => onChange(null)}>Use the photo of {linkName(link, world)}</button>}
      </div>
      {open && <div className="gallery">{APP_PHOTOS.map((n) => <button key={n} type="button" aria-label={n.replaceAll('-', ' ')} aria-pressed={photo === n} onClick={() => (onChange(n), setOpen(false))}><img src={`/photos/${n}.jpg`} alt="" loading="lazy" /></button>)}</div>}
    </div>
  );
}

/** Cards in an order, one open at a time. */
function Items<T extends { photo: string | null }>({ list, blank, most, world, name, link, form, onChange }: {
  list: T[]; blank: T; most: number; world: World; name: (x: T) => string; link: (x: T) => string; form: (x: T, edit: (part: Partial<T>) => void) => ReactNode; onChange: (list: T[]) => void;
}) {
  const [open, setOpen] = useState(-1);
  useEffect(() => {
    // Bring the card being changed into the preview.
    const row = document.querySelector('.p-alone .p-row');
    const card = row?.children[open];
    if (row && card) row.scrollBy({ left: card.getBoundingClientRect().left - row.getBoundingClientRect().left - 14, behavior: 'smooth' });
  }, [open]);
  const move = (i: number, by: number) => {
    const next = [...list];
    [next[i], next[i + by]] = [next[i + by], next[i]];
    setOpen(-1);
    onChange(next);
  };
  return (
    <Section title="Cards">
      <ol className="items">
        {list.map((x, i) => {
          const off = whyOff(link(x), world, x);
          const title = name(x) || 'New card';
          return (
            <li key={i} className={open === i ? 'open' : ''}>
              <div className="item">
                <CardPhoto photo={x.photo} link={link(x)} world={world} />
                <button type="button" aria-expanded={open === i} onClick={() => setOpen(open === i ? -1 : i)}><b>{title}</b><small>{off ? <span className="warn">Not showing: {off}</span> : `Opens ${linkName(link(x), world)}`}</small></button>
                <button type="button" className="icon" disabled={i === 0} onClick={() => move(i, -1)} aria-label={`Move ${title} up`}><Icon name="up" size={17} /></button>
                <button type="button" className="icon" disabled={i === list.length - 1} onClick={() => move(i, 1)} aria-label={`Move ${title} down`}><Icon name="down" size={17} /></button>
                <button type="button" className="icon" onClick={() => (setOpen(-1), onChange(list.filter((_, n) => n !== i)))} aria-label={`Remove ${title}`}><Icon name="close" size={17} /></button>
              </div>
              {open === i && <div className="item-form">{form(x, (part) => onChange(list.map((y, n) => (n === i ? { ...y, ...part } : y))))}</div>}
            </li>
          );
        })}
      </ol>
      {list.length < most && <button type="button" className="btn" onClick={() => (onChange([...list, blank]), setOpen(list.length))}>Add a card</button>}
    </Section>
  );
}

function RowFields({ s, world, put }: { s: AdminSection; world: World; put: (c: Partial<HomeContent>) => void }) {
  const { look, category, ids = [] } = s.content;
  const { categories, services } = world.catalog;
  const gone = ids.length - (category ? 0 : rowServices(s, world).length);
  const move = (i: number, by: number) => {
    const next = [...ids];
    [next[i], next[i + by]] = [next[i + by], next[i]];
    put({ ids: next });
  };
  return (
    <>
      <div className="pair">
        <Field label="Services"><select value={category ?? ''} onChange={(e) => put({ category: e.target.value || null, ids: [] })}><option value="">I choose them</option>{categories.map((c) => <option key={c.slug} value={c.slug}>Everything in {c.label}</option>)}</select></Field>
        <div className="field"><span>Size</span><Choice label="Size" value={look!} onPick={(v) => put({ look: v })} options={[['shelf', 'Large, with price'], ['tiles', 'Small photos']]} /></div>
      </div>
      {!category && (
        <Section title="Chosen services">
          <ol className="items">
            {ids.map((id, i) => {
              const v = services.find((x) => x.id === id)!;
              const off = whyOff(`/service/${id}`, world);
              return (
                <li key={id}><div className="item">
                  <CardPhoto photo={null} link={`/service/${id}`} world={world} />
                  <span><b>{v.name}</b>{off && <small className="warn">Not showing: {off}</small>}</span>
                  <button type="button" className="icon" disabled={i === 0} onClick={() => move(i, -1)} aria-label={`Move ${v.name} up`}><Icon name="up" size={17} /></button>
                  <button type="button" className="icon" disabled={i === ids.length - 1} onClick={() => move(i, 1)} aria-label={`Move ${v.name} down`}><Icon name="down" size={17} /></button>
                  <button type="button" className="icon" onClick={() => put({ ids: ids.filter((x) => x !== id) })} aria-label={`Remove ${v.name}`}><Icon name="close" size={17} /></button>
                </div></li>
              );
            })}
          </ol>
          {ids.length < 15 && (
            <select aria-label="Add a service" value="" onChange={(e) => put({ ids: [...ids, e.target.value] })}>
              <option value="" disabled>Add a service…</option>
              {categories.map((c) => <optgroup key={c.slug} label={c.label}>{services.filter((x) => x.categorySlug === c.slug && !ids.includes(x.id)).map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</optgroup>)}
            </select>
          )}
          {gone > 0 && <p className="hint">Hidden services come back here by themselves when you show them again.</p>}
        </Section>
      )}
    </>
  );
}

function GreetingFields({ own, onChange }: { own: Greeting | null; onChange: (own: Greeting | null) => void }) {
  const now = season();
  const edit = (part: Partial<Greeting>) => onChange({ ...own!, ...part });
  return (
    <>
      <Choice label="Which greeting" value={own ? 'own' : 'season'} onPick={(v) => onChange(v === 'own' ? { line1: '', line2: '', note: '', scene: now.scene, startsOn: null, endsOn: null } : null)} options={[['season', 'Follow the season'], ['own', 'My own']]} />
      {!own && <p className="hint">The app changes it by itself: New Year, summer, monsoon, the festive season, and “Home refresh” in between. Now it is {now.name}.</p>}
      {own && (
        <>
          <div className="pair">
            <Field label="First big word"><input value={own.line1} maxLength={10} onChange={(e) => edit({ line1: e.target.value.toUpperCase() })} placeholder="HAPPY" /></Field>
            <Field label="Second big word"><input value={own.line2} maxLength={10} onChange={(e) => edit({ line2: e.target.value.toUpperCase() })} placeholder="HOLI" /></Field>
            <Field label="Small line"><input value={own.note} maxLength={22} onChange={(e) => edit({ note: e.target.value.toUpperCase() })} placeholder="COLOURS, NO MESS" /></Field>
            <Field label="Moving picture"><select value={own.scene} onChange={(e) => edit({ scene: e.target.value as Greeting['scene'] })}>{Object.entries(SCENES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
          </div>
          <Dates of={own} onChange={edit} />
          <p className="hint">After the last day, the app follows the season again.</p>
        </>
      )}
    </>
  );
}

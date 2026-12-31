import { useState, type FormEvent, type ReactNode } from 'react';
import { toast, uploadPhoto, useChange } from '../api';
import { PARTS } from '../charts';
import { inr } from '../format';
import { Photo, PhotoPicker, type Chosen } from '../photo';
import type { AdminService, CatalogData, Rules } from '../types';
import { Badge, Confirm, Modal, Section } from '../ui';

type Pack = { name: string; desc: string; price: string };
type Form = {
  name: string; categorySlug: string; durationLabel: string; meta: string; price: string; strike: string; included: string;
  packages: Pack[]; popular: boolean; image: string | null; clearRating: boolean;
};

const blank: Form = { name: '', categorySlug: '', durationLabel: '', meta: '', price: '', strike: '', included: '', packages: [], popular: false, image: null, clearRating: false };
const fill = (s: AdminService): Form => ({
  name: s.name, categorySlug: s.categorySlug, durationLabel: s.durationLabel, meta: s.meta, price: String(s.price), strike: s.strike ? String(s.strike) : '',
  included: s.included.join('\n'), packages: s.packages.map((p) => ({ ...p, price: String(p.price) })), popular: s.popular, image: s.image, clearRating: false,
});
const whole = (text: string) => (/^\d+$/.test(text.trim()) ? Number(text) : 0);

/** The same sums as fixora-backend/app/services/pricing.py, for one visit without offers. */
function split(price: number, r: Rules) {
  const percent = (n: number, p: number) => Math.floor((n * p + 50) / 100);
  const gst = percent(price + r.visitFee, r.gstPercent);
  const income = percent(price, r.platformFeePercent) + r.visitFee;
  return { total: price + r.visitFee + gst, income, workers: price + r.visitFee - income, gst };
}

const Field = ({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) => (
  <label className="field"><span>{label}</span>{children}{hint && <small>{hint}</small>}</label>
);

export function ServiceForm({ data, service, category, onClose }: { data: CatalogData; service?: AdminService; category: string | null; onClose: () => void }) {
  const [start] = useState<Form>(() => (service ? fill(service) : { ...blank, categorySlug: data.categories.some((c) => c.slug === category) ? category! : data.categories[0].slug }));
  const [f, setF] = useState(start);
  const [chosen, setChosen] = useState<Chosen | null>(null);
  const [problem, setProblem] = useState('');
  const [saving, setSaving] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const { run, busy } = useChange();
  const set = (part: Partial<Form>) => (setProblem(''), setF((old) => ({ ...old, ...part })));
  const setPack = (i: number, part: Partial<Pack>) => set({ packages: f.packages.map((p, n) => (n === i ? { ...p, ...part } : p)) });

  const cat = data.categories.find((c) => c.slug === f.categorySlug)!;
  const packs = f.packages.length > 0;
  const price = whole(packs ? f.packages[0].price : f.price);
  const strike = whole(f.strike);
  const included = f.included.split('\n').map((l) => l.trim()).filter(Boolean);
  const dirty = !!chosen || JSON.stringify(f) !== JSON.stringify(start);
  const close = () => (dirty ? setLeaving(true) : onClose());
  const bill = split(price, data.rules);

  function check(): string {
    if (f.name.trim().length < 3) return 'Give the service a name.';
    if (f.durationLabel.trim().length < 2) return 'Say how long it takes, like 45 min.';
    if (packs && f.packages.some((p) => p.name.trim().length < 2 || !whole(p.price))) return 'Every package needs a name and a price in whole rupees.';
    if (packs && new Set(f.packages.map((p) => p.name.trim().toLowerCase())).size < f.packages.length) return 'Two packages have the same name.';
    if (!price) return 'Add a price in whole rupees.';
    if (Math.max(price, ...f.packages.map((p) => whole(p.price))) > 500000) return 'The highest price is ₹5,00,000.';
    if (f.strike.trim() && strike <= price) return 'The old price has to be higher than the price. Leave it empty if there is none.';
    if (!included.length) return 'Write at least one thing that is included.';
    if (included.length > 12) return 'Keep what’s included to 12 lines.';
    if (included.some((l) => l.length < 2 || l.length > 120)) return 'Each line of what’s included can have up to 120 letters.';
    return '';
  }

  async function save(e: FormEvent) {
    e.preventDefault();
    const wrong = check();
    if (wrong) return setProblem(wrong);
    setSaving(true);
    try {
      const image = chosen ? await uploadPhoto(chosen.blob) : f.image;
      const body = {
        ...f, image, included, name: f.name.trim(), price, strike: strike || null,
        packages: f.packages.map((p) => ({ name: p.name.trim(), desc: p.desc.trim(), price: whole(p.price) })),
      };
      if (await run(service ? `/catalog/services/${service.id}` : '/catalog/services', body, service ? `${body.name} saved` : `${body.name} is on the app now`)) onClose();
    } catch (e) {
      toast.set({ text: (e as Error).message, bad: true });
    } finally {
      setSaving(false);
    }
  }

  const picture = { image: f.image, builtIn: !!service?.builtIn, icon: cat.icon, tint: cat.tint, own: service?.id ?? '' };
  return (
    <Modal side title={service ? <>{service.name} {service.hidden && <Badge tone="quiet">Hidden</Badge>}</> : 'Add a service'} onClose={close}>
      <form className="editor" onSubmit={save} noValidate>
        <div className="look">
          <div className="phone-card" aria-label="How it looks in the app">
            {chosen ? <div className="photo"><img src={chosen.url} alt="" /></div> : <Photo of={picture} />}
            <span className="add">Add</span>
            <b>{f.name.trim() || 'Service name'}</b>
            <span className="facts-line">{service?.rating && !f.clearRating ? <><i>★</i> {service.rating.toFixed(2)} ({service.reviews})</> : <em>New</em>} · {f.durationLabel.trim() || 'time'}</span>
            <span className="price"><b>{price ? inr(price) : '₹–'}</b>{strike > price && <s>{inr(strike)}</s>}</span>
          </div>
          <PhotoPicker onPick={(c) => (setProblem(''), setChosen(c))} onReset={service?.builtIn && (chosen || f.image) ? () => (setChosen(null), set({ image: null })) : undefined} />
        </div>

        <Field label="Name"><input value={f.name} maxLength={60} onChange={(e) => set({ name: e.target.value })} placeholder="Window cleaning" /></Field>
        <div className="pair">
          <Field label="Category"><select value={f.categorySlug} onChange={(e) => set({ categorySlug: e.target.value })}>{data.categories.map((c) => <option key={c.slug} value={c.slug}>{c.label}{c.hidden && ' (hidden)'}</option>)}</select></Field>
          <Field label="How long it takes"><input value={f.durationLabel} maxLength={20} onChange={(e) => set({ durationLabel: e.target.value })} placeholder="45 min" /></Field>
        </div>
        <Field label="Short line under the name (optional)"><input value={f.meta} maxLength={80} onChange={(e) => set({ meta: e.target.value })} placeholder="45 min · up to 8 windows" /></Field>

        <Section title="Price">
          <div className="pair">
            {packs ? <p className="hint">The app shows the first package’s price, {price ? inr(price) : '₹–'}.</p> : <Field label="Price in ₹"><input inputMode="numeric" value={f.price} onChange={(e) => set({ price: e.target.value })} placeholder="399" /></Field>}
            <Field label="Old price, crossed out (optional)" hint="Only a price you really charged before."><input inputMode="numeric" value={f.strike} onChange={(e) => set({ strike: e.target.value })} /></Field>
          </div>
          {price > 0 && (
            <div className="means">
              <p>For one {inr(price)} booking, the customer pays <b>{inr(bill.total)}</b> with the {inr(data.rules.visitFee)} visit fee and GST.</p>
              <ul className="shares">{PARTS.map((p) => <li key={p.key}><i style={{ background: p.color }} />{p.label}<b>{inr(bill[p.key])}</b></li>)}</ul>
            </div>
          )}
          {packs ? (
            <>
              {f.packages.map((p, i) => (
                <fieldset key={i} className="pack">
                  <legend>Package {i + 1}</legend>
                  <div className="pair">
                    <Field label="Name"><input value={p.name} maxLength={60} onChange={(e) => setPack(i, { name: e.target.value })} /></Field>
                    <Field label="Price in ₹"><input inputMode="numeric" value={p.price} onChange={(e) => setPack(i, { price: e.target.value })} /></Field>
                  </div>
                  <Field label="What it is"><input value={p.desc} maxLength={200} onChange={(e) => setPack(i, { desc: e.target.value })} /></Field>
                  <button type="button" className="link" onClick={() => set({ packages: f.packages.filter((_, n) => n !== i), ...(f.packages.length === 1 && { price: p.price }) })}>Remove package {i + 1}</button>
                </fieldset>
              ))}
              {f.packages.length < 6 && <button type="button" className="btn" onClick={() => set({ packages: [...f.packages, { name: '', desc: '', price: '' }] })}>Add another package</button>}
            </>
          ) : (
            <button type="button" className="link" onClick={() => set({ packages: [{ name: 'Standard', desc: '', price: f.price }, { name: 'Premium', desc: '', price: '' }] })}>Offer packages, like Standard and Premium</button>
          )}
        </Section>

        <Section title="What’s included">
          <Field label="One thing on each line"><textarea rows={5} value={f.included} onChange={(e) => set({ included: e.target.value })} placeholder={'Glass cleaned on both sides\nFrames and tracks wiped'} /></Field>
        </Section>

        <label className="check"><input type="checkbox" checked={f.popular} onChange={(e) => set({ popular: e.target.checked })} /><span>Show in “Popular services” on the home page</span></label>
        {!!service?.rating && (
          <label className="check"><input type="checkbox" checked={f.clearRating} onChange={(e) => set({ clearRating: e.target.checked })} /><span>Remove the sample rating<small>{service.rating.toFixed(2)} ({service.reviews}) is made up. Remove it before real customers come: the app will say “New”.</small></span></label>
        )}

        {problem && <p className="error" role="alert">{problem}</p>}
        <footer className="stick">
          {service && (
            <button type="button" className={`btn${service.hidden ? '' : ' danger'}`} disabled={busy || saving || dirty} title={dirty ? 'Save or undo your changes first' : ''}
              onClick={() => run(`/catalog/services/${service.id}/${service.hidden ? 'show' : 'hide'}`, {}, service.hidden ? `${service.name} is on the app again` : `${service.name} is hidden. Bookings already made stay as they are.`)}>
              {service.hidden ? 'Show in the app' : 'Hide from the app'}
            </button>
          )}
          <button className="btn main" disabled={busy || saving || (!!service && !dirty)}>{busy || saving ? 'Saving…' : service ? 'Save' : 'Add service'}</button>
        </footer>
      </form>
      {leaving && <Confirm danger busy={false} title="Leave without saving?" text="What you changed here will be lost." action="Leave" onClose={() => setLeaving(false)} onYes={onClose} />}
    </Modal>
  );
}

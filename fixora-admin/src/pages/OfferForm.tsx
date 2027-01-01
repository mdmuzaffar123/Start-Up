import { useState, type FormEvent } from 'react';
import { useChange } from '../api';
import { AppIcon } from '../appIcons';
import { offerOff, split } from '../bill';
import { PARTS } from '../charts';
import { date, inr, num, plural, todayIst } from '../format';
import type { AdminOffer, CatalogData } from '../types';
import { Choice, Confirm, Facts, Field, Modal, Section, whole } from '../ui';
import { StateBadge } from './Offers';

type Form = {
  code: string; kind: 'percent' | 'amount'; value: string; maxOff: string; minSpend: string; categorySlug: string; who: 'all' | 'first';
  perCustomer: string; totalUses: string; startsOn: string; endsOn: string; listed: boolean;
};
const text = (n: number | null | undefined) => (n ? String(n) : '');
const fill = (o?: AdminOffer): Form => ({
  code: o?.code ?? '', kind: o?.amount ? 'amount' : 'percent', value: text(o?.percent ?? o?.amount), maxOff: text(o?.maxOff), minSpend: text(o?.minSpend),
  categorySlug: o?.categorySlug ?? '', who: o?.firstBooking ? 'first' : 'all', perCustomer: o ? text(o.perCustomer) : '1', totalUses: text(o?.totalUses),
  startsOn: o?.startsOn ?? '', endsOn: o?.endsOn ?? '', listed: o?.listed ?? true,
});

export function OfferForm({ offer, data, onClose }: { offer?: AdminOffer; data: CatalogData; onClose: () => void }) {
  const [start] = useState(() => fill(offer));
  const [f, setF] = useState(start);
  const [problem, setProblem] = useState('');
  const [leaving, setLeaving] = useState(false);
  const [example, setExample] = useState('');
  const { run, busy } = useChange();
  const set = (part: Partial<Form>) => (setProblem(''), setF((old) => ({ ...old, ...part })));
  const dirty = JSON.stringify(f) !== JSON.stringify(start);

  const value = whole(f.value);
  const terms = {
    percent: f.kind === 'percent' ? value || null : null, maxOff: f.kind === 'percent' ? whole(f.maxOff) || null : null,
    amount: f.kind === 'amount' ? value || null : null, minSpend: whole(f.minSpend),
  };
  const category = data.categories.find((c) => c.slug === f.categorySlug);
  const title = value ? `${f.kind === 'percent' ? `${value}%` : inr(value)} off${category ? ` ${category.label}${f.who === 'first' ? ' on your first booking' : ''}` : f.who === 'first' ? ' your first booking' : ''}` : 'Your offer';

  // What it means in money: for each service it works on, booked once.
  const services = data.services.filter((s) => !s.hidden && (!category || s.categorySlug === category.slug));
  const fits = services.filter((s) => s.price >= terms.minSpend);
  const losing = value ? fits.filter((s) => split(s.price, data.rules, offerOff(terms, s.price)).income < 0) : [];
  const chosen = fits.find((s) => s.id === example) ?? losing[0] ?? [...fits].sort((a, b) => b.jobs - a.jobs)[0];
  const bill = chosen && split(chosen.price, data.rules, offerOff(terms, chosen.price));

  function check(): string {
    if (!offer && !/^[A-Z0-9]{3,20}$/.test(f.code)) return 'The code needs 3 to 20 letters and numbers, without spaces.';
    if (!value) return f.kind === 'percent' ? 'How many percent off?' : 'How many rupees off?';
    if (f.kind === 'percent' && value > 90) return 'The most is 90%.';
    for (const [v, name] of [[f.maxOff, 'The most it takes off'], [f.minSpend, 'The smallest order'], [f.perCustomer, 'Times for each customer'], [f.totalUses, 'Times in all']]) {
      if (v.trim() && !whole(v) && v.trim() !== '0') return `${name} has to be a whole number.`;
    }
    if (f.startsOn && f.endsOn && f.endsOn < f.startsOn) return 'The last day is before the first.';
    if (!offer && f.endsOn && f.endsOn < todayIst()) return 'The last day is already over.';
    return '';
  }

  async function save(e: FormEvent) {
    e.preventDefault();
    const wrong = check();
    if (wrong) return setProblem(wrong);
    const body = {
      ...terms, categorySlug: f.categorySlug || null, firstBooking: f.who === 'first', perCustomer: whole(f.perCustomer) || null, totalUses: whole(f.totalUses) || null,
      startsOn: f.startsOn || null, endsOn: f.endsOn || null, listed: f.listed,
    };
    const done = offer ? `${offer.code} saved` : !f.startsOn || f.startsOn <= todayIst() ? `${f.code} is running now` : `${f.code} starts on ${date(f.startsOn)}`;
    if (await run(offer ? `/offers/${offer.code}` : '/offers', offer ? body : { ...body, code: f.code }, done)) onClose();
  }

  return (
    <Modal side title={offer ? <>{offer.code} <StateBadge state={offer.state} /></> : 'Add an offer'} onClose={() => (dirty ? setLeaving(true) : onClose())}>
      {offer && (
        <Facts rows={[
          ['Used', `${plural(offer.uses, 'time')}${offer.totalUses ? ` of ${num(offer.totalUses)}` : ''}`],
          ['Finished jobs', num(offer.jobs)],
          ...(offer.given === null ? [] : [['Given off', inr(offer.given)], ['Customers paid', inr(offer.sales ?? 0)], ['Fixora earned', inr(offer.income ?? 0)]] as [string, string][]),
        ]} />
      )}
      <form className="editor" onSubmit={save} noValidate>
        <div className="look offer-look">
          <div className="coupon" aria-label="How it looks in the app’s cart">
            <AppIcon name="gift" size={20} />
            <div><b>{title}</b><small>{[f.code || 'CODE', terms.maxOff && `up to ${inr(terms.maxOff)}`, terms.minSpend > 0 && `on ${inr(terms.minSpend)} or more`].filter(Boolean).join(' · ')}</small></div>
            <b className="save">{bill && value ? `Save ${inr(bill.off)}` : 'Save'}</b>
          </div>
        </div>

        {!offer && <Field label="Code" hint="What customers see or type, like DIWALI100. It can’t be changed later."><input value={f.code} maxLength={20} autoCapitalize="characters" spellCheck={false} onChange={(e) => set({ code: e.target.value.toUpperCase().replace(/\s/g, '') })} /></Field>}

        <Section title="Discount">
          <Choice label="Kind of discount" value={f.kind} onPick={(kind) => set({ kind, value: '' })} options={[['percent', 'Percent'], ['amount', 'Rupees']]} />
          <div className="pair">
            <Field label={f.kind === 'percent' ? 'Percent off' : 'Rupees off'}><input inputMode="numeric" value={f.value} onChange={(e) => set({ value: e.target.value })} placeholder={f.kind === 'percent' ? '20' : '100'} /></Field>
            {f.kind === 'percent' && <Field label="At most, in ₹ (optional)" hint="Keeps big orders safe."><input inputMode="numeric" value={f.maxOff} onChange={(e) => set({ maxOff: e.target.value })} placeholder="200" /></Field>}
          </div>
          {bill && value > 0 && (
            <div className={`means${losing.length ? ' loss' : ''}`}>
              <label className="example">When someone books
                <select value={chosen.id} onChange={(e) => setExample(e.target.value)}>{fits.map((s) => <option key={s.id} value={s.id}>{s.name}, {inr(s.price)}</option>)}</select>
              </label>
              <p>They pay <b>{inr(bill.total)}</b> instead of {inr(split(chosen.price, data.rules).total)}.</p>
              <ul className="shares">{PARTS.map((p) => <li key={p.key}><i style={{ background: p.color }} />{p.label}<b className={bill[p.key] < 0 ? 'bad' : ''}>{inr(bill[p.key])}</b></li>)}</ul>
              {losing.length > 0
                ? <p className="warn" role="status">You lose money on {losing.length === fits.length ? 'every service' : `${num(losing.length)} of ${plural(fits.length, 'service')}`}, because Fixora pays for the discount. That can be fine to win new customers, but set a limit.</p>
                : <p className="good">Fixora still earns something on every service.</p>}
            </div>
          )}
          {value > 0 && !fits.length && <p className="note">No service costs that much by itself, so customers need several in one order.</p>}
        </Section>

        <Section title="Who can use it">
          <Choice label="Who can use it" value={f.who} onPick={(who) => set({ who })} options={[['all', 'Everyone'], ['first', 'Only for a first booking']]} />
          <div className="pair">
            <Field label="Times for each customer" hint="Empty means no limit."><input inputMode="numeric" value={f.perCustomer} onChange={(e) => set({ perCustomer: e.target.value })} /></Field>
            <Field label="Times in all" hint="Stops by itself after this many."><input inputMode="numeric" value={f.totalUses} onChange={(e) => set({ totalUses: e.target.value })} placeholder="No limit" /></Field>
          </div>
        </Section>

        <Section title="When it works">
          <div className="pair">
            <Field label="For"><select value={f.categorySlug} onChange={(e) => set({ categorySlug: e.target.value })}><option value="">All services</option>{data.categories.map((c) => <option key={c.slug} value={c.slug}>{c.label}{c.hidden && ' (hidden)'}</option>)}</select></Field>
            <Field label="Smallest order in ₹ (optional)"><input inputMode="numeric" value={f.minSpend} onChange={(e) => set({ minSpend: e.target.value })} placeholder="499" /></Field>
            <Field label="First day (optional)"><input type="date" value={f.startsOn} onChange={(e) => set({ startsOn: e.target.value })} /></Field>
            <Field label="Last day (optional)"><input type="date" value={f.endsOn} min={f.startsOn || undefined} onChange={(e) => set({ endsOn: e.target.value })} /></Field>
          </div>
        </Section>

        <label className="check"><input type="checkbox" checked={!f.listed} onChange={(e) => set({ listed: !e.target.checked })} /><span>Secret code<small>It isn’t shown in the cart. Only people you tell can type it, for example the followers of one person.</small></span></label>

        {offer && offer.uses > 0 && dirty && <p className="note">Bookings already made keep the discount they got.</p>}
        {problem && <p className="error" role="alert">{problem}</p>}
        <footer className="stick">
          {offer && !['ended', 'used_up'].includes(offer.state) && (
            <button type="button" className={`btn${offer.state === 'paused' ? '' : ' danger'}`} disabled={busy || dirty} title={dirty ? 'Save or undo your changes first' : ''}
              onClick={() => run(`/offers/${offer.code}/${offer.state === 'paused' ? 'resume' : 'pause'}`, {}, offer.state === 'paused' ? `${offer.code} is on again` : `${offer.code} is off. Nobody can use it now.`)}>
              {offer.state === 'paused' ? 'Turn on' : 'Turn off'}
            </button>
          )}
          <button className="btn main" disabled={busy || (!!offer && !dirty)}>{busy ? 'Saving…' : offer ? 'Save' : 'Add offer'}</button>
        </footer>
      </form>
      {leaving && <Confirm danger busy={false} title="Leave without saving?" text="What you changed here will be lost." action="Leave" onClose={() => setLeaving(false)} onYes={onClose} />}
    </Modal>
  );
}

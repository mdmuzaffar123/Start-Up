import { useState, type FormEvent } from 'react';
import { toast, uploadPhoto, useChange } from '../api';
import { AppIcon, ICON_LABELS, ICON_NAMES, TINTS } from '../appIcons';
import { CATEGORY_PHOTO, Photo, PhotoPicker, type Chosen } from '../photo';
import type { AdminCategory } from '../types';
import { Badge, Confirm, Modal } from '../ui';

export function CategoryForm({ category, onClose }: { category?: AdminCategory; onClose: () => void }) {
  const [start] = useState(() => ({ label: category?.label ?? '', icon: category?.icon ?? 'home', tint: category?.tint ?? 'clean', image: category?.image ?? null }));
  const [f, setF] = useState(start);
  const [chosen, setChosen] = useState<Chosen | null>(null);
  const [problem, setProblem] = useState('');
  const [saving, setSaving] = useState(false);
  const [asking, setAsking] = useState<'leave' | 'hide' | null>(null);
  const { run, busy } = useChange();
  const dirty = !!chosen || JSON.stringify(f) !== JSON.stringify(start);

  async function save(e: FormEvent) {
    e.preventDefault();
    if (f.label.trim().length < 2) return setProblem('Give the category a name.');
    setSaving(true);
    try {
      const body = { ...f, label: f.label.trim(), image: chosen ? await uploadPhoto(chosen.blob) : f.image };
      if (await run(category ? `/catalog/categories/${category.slug}` : '/catalog/categories', body, category ? `${body.label} saved` : `${body.label} added. Now add services to it.`)) onClose();
    } catch (e) {
      toast.set({ text: (e as Error).message, bad: true });
    } finally {
      setSaving(false);
    }
  }
  const flip = async (what: 'hide' | 'show') => (await run(`/catalog/categories/${category!.slug}/${what}`, {}, what === 'hide' ? `${category!.label} is hidden` : `${category!.label} is on the app again`)) && setAsking(null);

  return (
    <Modal side title={category ? <>{category.label} {category.hidden && <Badge tone="quiet">Hidden</Badge>}</> : 'Add a category'} onClose={() => (dirty ? setAsking('leave') : onClose())}>
      <form className="editor" onSubmit={save} noValidate>
        <div className="look">
          <div className="phone-tile" aria-label="How it looks in the app">
            {chosen ? <div className="photo"><img src={chosen.url} alt="" /></div> : <Photo of={{ ...f, builtIn: !!category?.builtIn, own: CATEGORY_PHOTO[category?.slug ?? ''] }} />}
            <b>{f.label.trim() || 'Category'}</b>
          </div>
          <PhotoPicker onPick={(c) => (setProblem(''), setChosen(c))} onReset={category?.builtIn && (chosen || f.image) ? () => (setChosen(null), setF({ ...f, image: null })) : undefined} />
        </div>
        <label className="field"><span>Name</span><input value={f.label} maxLength={24} onChange={(e) => (setProblem(''), setF({ ...f, label: e.target.value }))} placeholder="Gardening" /></label>
        <fieldset className="choose"><legend>Icon, used where there is no photo</legend>
          {ICON_NAMES.map((n) => <button key={n} type="button" aria-label={ICON_LABELS[n]} title={ICON_LABELS[n]} aria-pressed={f.icon === n} onClick={() => setF({ ...f, icon: n })}><AppIcon name={n} size={22} /></button>)}
        </fieldset>
        <fieldset className="choose"><legend>Colour behind the icon</legend>
          {Object.entries(TINTS).map(([n, t]) => <button key={n} type="button" aria-label={t.label} title={t.label} aria-pressed={f.tint === n} style={{ background: t.bg, color: t.fg }} onClick={() => setF({ ...f, tint: n })}><AppIcon name={f.icon} size={22} /></button>)}
        </fieldset>
        {!category && <p className="hint">Workers can choose this as a skill when they register. Nobody gets its bookings until you approve a worker who does it.</p>}
        {problem && <p className="error" role="alert">{problem}</p>}
        <footer className="stick">
          {category && (category.hidden
            ? <button type="button" className="btn" disabled={busy || dirty} onClick={() => flip('show')}>Show in the app</button>
            : <button type="button" className="btn danger" disabled={busy || dirty} onClick={() => setAsking('hide')}>Hide from the app</button>)}
          <button className="btn main" disabled={busy || saving || (!!category && !dirty)}>{busy || saving ? 'Saving…' : category ? 'Save' : 'Add category'}</button>
        </footer>
      </form>
      {asking === 'leave' && <Confirm danger busy={false} title="Leave without saving?" text="What you changed here will be lost." action="Leave" onClose={() => setAsking(null)} onYes={onClose} />}
      {asking === 'hide' && <Confirm danger busy={busy} title={`Hide ${category!.label}?`} text="Customers won’t see it or anything in it. Bookings already made stay as they are. You can show it again at any time." action="Hide" onClose={() => setAsking(null)} onYes={() => flip('hide')} />}
    </Modal>
  );
}

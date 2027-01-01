import { useSearchParams } from 'react-router-dom';
import { todayIst } from './format';
import { readRange, shift, type Preset, type Range } from './period';
import { Icon } from './ui';

/** The chosen dates, kept in the address bar. `first` is the preset to start with. */
export function useDates(presets: readonly Preset[], first: string) {
  const today = todayIst();
  const [search, setSearch] = useSearchParams();
  const range = readRange(search, today, presets, first);
  const set = (part: Record<string, string | null>) =>
    setSearch((old) => {
      const next = new URLSearchParams(old);
      Object.entries({ from: null, to: null, p: null, ...part }).forEach(([k, v]) => (v === null ? next.delete(k) : next.set(k, v)));
      return next;
    });
  return { today, range, presets, go: (r: Range | null) => r && set({ from: r.start, to: r.end }), pick: (id: string) => set({ p: id === first ? null : id }) };
}

export function Dates({ today, range, presets, go, pick }: ReturnType<typeof useDates>) {
  const next = shift(range, 1, today);
  return (
    <>
      <div className="tabs" role="group" aria-label="Period">
        {presets.map((p) => <button key={p.id} aria-pressed={range.preset === p.id} onClick={() => pick(p.id)}>{p.label}</button>)}
      </div>
      <div className="dates">
        <button className="icon" onClick={() => go(shift(range, -1, today))} aria-label="Earlier"><Icon name="left" /></button>
        <input type="date" aria-label="From" value={range.start} min="2024-01-01" max={range.end} onChange={(e) => e.target.value && e.target.value <= range.end && go({ start: e.target.value, end: range.end })} />
        <span>to</span>
        <input type="date" aria-label="To" value={range.end} min={range.start} max={today} onChange={(e) => e.target.value >= range.start && e.target.value <= today && go({ start: range.start, end: e.target.value })} />
        <button className="icon" disabled={!next} onClick={() => go(next)} aria-label="Later"><Icon name="right" /></button>
      </div>
    </>
  );
}

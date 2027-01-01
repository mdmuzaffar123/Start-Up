import { useEffect, useRef, useState } from 'react';
import { photoUrl } from './api';
import { AppIcon, TINTS } from './appIcons';

const LONGEST = 1200;

/** Turns whatever was chosen into a JPG small enough for a phone. Location and other hidden details are lost on the way. */
export async function shrink(file: File): Promise<{ blob: Blob; small: boolean }> {
  const picture = await createImageBitmap(file).catch(() => {
    throw new Error("This file can't be opened as a photo. Please choose a JPG, PNG or WebP.");
  });
  const scale = Math.min(1, LONGEST / Math.max(picture.width, picture.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(picture.width * scale);
  canvas.height = Math.round(picture.height * scale);
  const draw = canvas.getContext('2d')!;
  draw.fillStyle = '#fff'; // behind see-through parts
  draw.fillRect(0, 0, canvas.width, canvas.height);
  draw.drawImage(picture, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/jpeg', 0.82));
  if (!blob) throw new Error("This photo couldn't be prepared. Please try another one.");
  return { blob, small: Math.min(picture.width, picture.height) < 480 };
}

/** The app's own category photos, by name (fixora-app/src/data/photos.ts). */
export const CATEGORY_PHOTO: Record<string, string> = {
  cleaning: 'cleaner', salon: 'facial', ac: 'ac-service', plumbing: 'plumber', electrician: 'switch-socket', painting: 'wall-touchup', carpenter: 'carpenter', pest: 'mosquito',
};

type Pictured = { image: string | null; builtIn: boolean; icon: string; tint: string; own: string };

/** What the app shows: the uploaded photo, else the one that came with the app, else an icon. */
export function Photo({ of, className = '' }: { of: Pictured; className?: string }) {
  const src = of.image ? photoUrl(of.image) : of.builtIn ? `/photos/${of.own}.jpg` : null;
  const [failed, setFailed] = useState<string | null>(null);
  const tint = TINTS[of.tint] ?? TINTS.clean;
  return (
    <div className={`photo ${className}`} style={{ background: tint.bg, color: tint.fg }}>
      {src && failed !== src ? <img src={src} alt="" loading="lazy" onError={() => setFailed(src)} /> : <AppIcon name={of.icon} size={34} />}
    </div>
  );
}

/** A photo that was chosen but not saved yet. */
export type Chosen = { blob: Blob; url: string };

export function PhotoPicker({ onPick, onReset }: { onPick: (c: Chosen) => void; onReset?: () => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const [note, setNote] = useState<{ text: string; bad: boolean } | null>(null);
  const last = useRef('');
  useEffect(() => () => URL.revokeObjectURL(last.current), []);

  async function take(file?: File) {
    if (!file) return;
    setNote(null);
    try {
      const { blob, small } = await shrink(file);
      URL.revokeObjectURL(last.current);
      last.current = URL.createObjectURL(blob);
      onPick({ blob, url: last.current });
      if (small) setNote({ text: 'This photo is small, so it may look blurry in the app.', bad: false });
    } catch (e) {
      setNote({ text: (e as Error).message, bad: true });
    }
  }
  return (
    <div
      className={`picker${over ? ' over' : ''}`}
      onDragOver={(e) => (e.preventDefault(), setOver(true))}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => (e.preventDefault(), setOver(false), take(e.dataTransfer.files[0]))}
    >
      <button type="button" className="btn" onClick={() => input.current?.click()}>Choose a photo</button>
      <input ref={input} type="file" accept="image/*" hidden aria-label="Photo" onChange={(e) => (take(e.target.files?.[0]), (e.target.value = ''))} />
      <p className="hint">Or drop one here. Wide photos look best. Use your own photos, or free ones you are allowed to use.</p>
      {onReset && <button type="button" className="link" onClick={() => (setNote(null), onReset())}>Go back to the app’s own photo</button>}
      {note && <p className={note.bad ? 'error' : 'note'} role="alert">{note.text}</p>}
    </div>
  );
}

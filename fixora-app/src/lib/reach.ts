import { Platform } from 'react-native';
import { create } from 'zustand';
import { API_URL } from './server';

const SEND_MS = 30_000;
const WAKE_MS = 90_000;
const ASK_EVERY_MS = 2500;

/** True while we wait for a sleeping server: see components/Waking.tsx. */
export const useWaking = create(() => ({ waking: false }));

async function send(path: string, init?: RequestInit): Promise<Response> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), SEND_MS);
  try {
    return await fetch(API_URL + path, { ...init, signal: ctrl.signal });
  } finally {
    clearTimeout(timer);
  }
}

const isUp = () => send('/health').then((r) => r.ok, () => false);

/** The host's own error page. Errors from Fixora's server are always JSON. */
const isAsleep = (res: Response) => res.status >= 502 && res.status <= 504 && !res.headers.get('content-type')?.includes('json');

let waiting: Promise<boolean> | null = null;

/** Resolves to whether the server woke up. Everything that is waiting shares one wait. */
function wakeUp(): Promise<boolean> {
  return (waiting ??= (async () => {
    useWaking.setState({ waking: true });
    try {
      for (const end = Date.now() + WAKE_MS; Date.now() < end; ) {
        await new Promise((r) => setTimeout(r, ASK_EVERY_MS));
        if (await isUp()) return true;
      }
      return false;
    } finally {
      waiting = null;
      useWaking.setState({ waking: false });
    }
  })());
}

/**
 * fetch() from Fixora's server. A free server sleeps when nobody uses it, and its host answers with an
 * error page for up to a minute while it wakes. That request never got to Fixora, so it is safe to send again.
 */
export async function reach(path: string, init?: RequestInit): Promise<Response> {
  try {
    const res = await send(path, init);
    if (!isAsleep(res)) return res;
  } catch (e) {
    // A browser hides the host's error page and only says that it failed. Is anything there at all?
    const hidden = Platform.OS === 'web' && !(await isUp()) && (await fetch(`${API_URL}/health`, { mode: 'no-cors' }).then(() => true, () => false));
    if (!hidden) throw e;
  }
  if (!(await wakeUp())) throw new Error('The server did not wake up');
  return send(path, init);
}

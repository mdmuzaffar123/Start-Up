import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import type { CatalogData } from './types';

export const DEMO = import.meta.env.MODE === 'demo';
const HOST = location.hostname === 'localhost' ? '127.0.0.1' : location.hostname;
const API: string = import.meta.env.VITE_API_URL ?? `http://${HOST}:${DEMO ? 8020 : 8000}`;
const KEY = `fixora-admin-token${DEMO ? '-demo' : ''}`;

/** A value any component can read, and re-render on. */
function store<T>(value: T) {
  const listeners = new Set<() => void>();
  return {
    get: () => value,
    set: (next: T) => {
      value = next;
      listeners.forEach((l) => l());
    },
    use: () =>
      useSyncExternalStore(
        (l) => (listeners.add(l), () => listeners.delete(l)),
        () => value
      ),
  };
}

export const NOT_ADMIN = "This login isn't an admin"; // what the backend says
export const token = store(localStorage.getItem(KEY));
/** Shown on the login page, for example when the login ran out. */
export const loginNote = store('');
/** Goes up after every change, so whatever is on screen loads again. */
const version = store(0);
export const toast = store<{ text: string; bad: boolean } | null>(null);

export function logIn(value: string) {
  localStorage.setItem(KEY, value);
  loginNote.set('');
  token.set(value);
}
export function logOut(note = '') {
  localStorage.removeItem(KEY);
  loginNote.set(note);
  token.set(null);
}

export class ApiError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

/** True while we wait for a sleeping server. */
export const waking = store(false);
let waiting: Promise<boolean> | null = null;
const isUp = () => fetch(`${API}/health`).then((r) => r.ok, () => false);

/** Resolves to whether the server woke up. Everything that is waiting shares one wait. */
function wakeUp(): Promise<boolean> {
  return (waiting ??= (async () => {
    waking.set(true);
    try {
      for (const end = Date.now() + 90_000; Date.now() < end; ) {
        await new Promise((r) => setTimeout(r, 2500));
        if (await isUp()) return true;
      }
      return false;
    } finally {
      waiting = null;
      waking.set(false);
    }
  })());
}

/**
 * fetch() from the server. A free one sleeps when nobody uses it, and its host answers with an error page
 * for up to a minute while it wakes. A browser only says that it failed, so we ask whether anything is there.
 * That request never got to Fixora, so it is safe to send again. The app does the same in src/lib/reach.ts.
 */
async function reach(path: string, init: RequestInit): Promise<Response> {
  try {
    return await fetch(API + path, init);
  } catch (e) {
    const asleep = !init.signal?.aborted && !(await isUp()) && (await fetch(`${API}/health`, { mode: 'no-cors' }).then(() => true, () => false));
    if (!asleep || !(await wakeUp())) throw e;
    return fetch(API + path, init);
  }
}

export async function request<T>(path: string, { body, as = token.get(), signal }: { body?: object | Blob; as?: string | null; signal?: AbortSignal } = {}): Promise<T> {
  let res: Response;
  try {
    res = await reach(path, {
      method: body ? 'POST' : 'GET',
      headers: { ...(body && { 'Content-Type': body instanceof Blob ? body.type : 'application/json' }), ...(as && { Authorization: `Bearer ${as}` }) },
      body: body instanceof Blob ? body : body && JSON.stringify(body),
      signal,
    });
  } catch (e) {
    if (signal?.aborted) throw e;
    throw new ApiError("Can't reach the Fixora server. Check your internet, then try again in a minute.", 0);
  }
  const json = await res.json().catch(() => null);
  if (res.ok) return json;
  const message = typeof json?.detail === 'string' ? json.detail : 'Something went wrong. Check what you typed and try again.';
  if (as && as === token.get() && (res.status === 401 || message === NOT_ADMIN)) logOut(res.status === 401 ? 'Please log in again.' : message);
  throw new ApiError(message, res.status);
}

const admin = (path: string) => `/admin/api${path}`;

/** Loads from the admin API, and again after any change. Keeps showing the last answer meanwhile. `every` is in seconds. */
export function useLoad<T>(path: string | null, every?: number) {
  const v = version.use();
  const [tick, setTick] = useState(0);
  const [state, setState] = useState<{ data?: T; path?: string | null; error?: ApiError; loading: boolean }>({ loading: true });
  useEffect(() => {
    if (path === null) return;
    const ctrl = new AbortController();
    setState((s) => ({ ...s, loading: true }));
    request<T>(admin(path), { signal: ctrl.signal }).then(
      (data) => setState({ data, path, loading: false }),
      (error) => ctrl.signal.aborted || setState((s) => ({ ...(s.path === path && s), error, loading: false })) // never old numbers under a new heading
    );
    return () => ctrl.abort();
  }, [path, v, tick]);
  useEffect(() => {
    if (!every) return;
    const id = setInterval(() => document.hidden || setTick((t) => t + 1), every * 1000);
    return () => clearInterval(id);
  }, [every]);
  return { ...state, retry: () => setTick((t) => t + 1) };
}

/** Runs one change at a time and says how it went. Resolves to whether it worked. */
export function useChange() {
  const [busy, setBusy] = useState(false);
  const running = useRef(false);
  async function run(path: string, body: object, done: string) {
    if (running.current) return false;
    running.current = true;
    setBusy(true);
    try {
      await request(admin(path), { body });
      toast.set({ text: done, bad: false });
      return true;
    } catch (e) {
      toast.set({ text: (e as Error).message, bad: true });
      return false;
    } finally {
      running.current = false;
      setBusy(false);
      version.set(version.get() + 1); // even after a failure: something else may have changed it
    }
  }
  return { run, busy };
}

/** Photos are sent on their own; what comes back is saved with the service or category. */
export const uploadPhoto = async (photo: Blob) => (await request<{ path: string }>(admin('/photos'), { body: photo })).path;
export const photoUrl = (path: string) => API + path;

/** "ac" as "AC & appliance". */
export function useTradeNames() {
  const { data } = useLoad<CatalogData>('/catalog');
  return (slugs: string[]) => slugs.map((s) => data?.categories.find((c) => c.slug === s)?.label ?? s).join(', ');
}

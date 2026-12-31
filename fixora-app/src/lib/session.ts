import { device } from './device';
import type { AuthUser } from './auth';

/** Keeps the login on the device between launches. */
const KEY = 'fixora.session';

export type Session = { token: string; user: AuthUser };

export const saveSession = (session: Session) => device.set(KEY, JSON.stringify(session));
export const clearSession = () => device.remove(KEY);

/** The saved session, or null if there is none or it can't be read. */
export async function loadSession(): Promise<Session | null> {
  try {
    const s = JSON.parse((await device.get(KEY)) ?? 'null');
    return s?.token && s?.user ? (s as Session) : null;
  } catch {
    return null;
  }
}

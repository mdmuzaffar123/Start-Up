import { create } from 'zustand';
import { fetchMe, formatPhone, type AuthUser, type Contact, type SentOtp } from '@/lib/auth';
import { ApiError, request } from '@/lib/client';
import { clearSession, loadSession, saveSession } from '@/lib/session';
import { useProfile } from '@/store/profile';

type AuthState = {
  token: string | null;
  user: AuthUser | null;
  /** Where the last code went: what is being checked now. */
  to: Contact | null;
  /** How the code was sent; null when logged out or in the offline demo. */
  sent: SentOtp | null;
  /** True when the backend was unreachable and we fell back to local demo mode. */
  offline: boolean;
  /** A code is on its way. Without `sent`, this is the offline demo. */
  setPending: (to: Contact, sent: SentOtp | null) => void;
  /** Log in. Saved on the device, except for the fake offline-demo session. */
  setSession: (token: string, user: AuthUser) => void;
  /**
   * Called once at launch: bring back the saved login and check it with the
   * server. Resolves after RESTORE_WAIT_MS at most, so a slow network can't hold
   * up the splash; a rejection that arrives later still logs the user out.
   */
  restore: () => Promise<void>;
  saveProfile: (p: { name: string; email: string }) => Promise<void>;
  signOut: () => Promise<void>;
};

const RESTORE_WAIT_MS = 2500;

const LOGGED_OUT = { token: null, user: null, to: null, sent: null, offline: false };

export const useAuth = create<AuthState>((set, get) => ({
  ...LOGGED_OUT,
  setPending: (to, sent) => set({ to, sent, offline: !sent }),
  setSession: (token, user) => {
    set({ token, user, sent: null });
    useProfile.getState().update({ phone: formatPhone(user.phone), name: user.name, email: user.email });
    if (!get().offline) {
      saveSession({ token, user }).catch((e) => console.warn('[auth] could not save session', e));
    }
  },
  restore: async () => {
    const saved = await loadSession();
    if (!saved) return;
    get().setSession(saved.token, saved.user);

    const check = fetchMe(saved.token).then(
      async (user) => {
        // Ignore the answer if the user has logged out or in again meanwhile.
        if (get().token !== saved.token) return;
        if (user) get().setSession(saved.token, user);
        else await get().signOut();
      },
      () => {
        // Server unreachable: that says nothing about the token, so stay logged in.
      }
    );
    await Promise.race([check, new Promise<void>((done) => setTimeout(done, RESTORE_WAIT_MS))]);
  },
  saveProfile: async (p) => {
    const user = await asUser((t) => request<AuthUser>(t, 'PATCH', '/auth/me', p));
    get().setSession(get().token!, user);
  },
  signOut: async () => {
    set(LOGGED_OUT);
    useProfile.getState().reset();
    await clearSession().catch((e) => console.warn('[auth] could not clear session', e));
  },
}));

/** True when there is a real login. The offline demo has no account. */
export const isLoggedIn = () => !!useAuth.getState().token && !useAuth.getState().offline;

/** Run a request as the current user. A rejected token logs them out. */
export async function asUser<T>(run: (token: string) => Promise<T>): Promise<T> {
  const token = useAuth.getState().token;
  if (!token || !isLoggedIn()) throw new ApiError('Please log in first.', 401);
  try {
    const result = await run(token);
    if (useAuth.getState().token !== token) throw new ApiError('You were logged out.', 401);
    return result;
  } catch (e) {
    if (e instanceof ApiError && e.status === 401 && useAuth.getState().token === token) {
      useAuth.getState().signOut();
    }
    throw e;
  }
}

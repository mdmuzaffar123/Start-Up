import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import type { AuthUser } from './auth';

/**
 * Keeps the login session on the device between launches.
 * Native: encrypted (iOS Keychain / Android Keystore).
 * Web preview: localStorage, because SecureStore has no web implementation.
 */
const KEY = 'fixora.session';

export type Session = { token: string; user: AuthUser };

export async function saveSession(session: Session): Promise<void> {
  const raw = JSON.stringify(session);
  if (Platform.OS === 'web') localStorage.setItem(KEY, raw);
  else await SecureStore.setItemAsync(KEY, raw);
}

export async function clearSession(): Promise<void> {
  if (Platform.OS === 'web') localStorage.removeItem(KEY);
  else await SecureStore.deleteItemAsync(KEY);
}

/** The saved session, or null if there is none or it can't be read. */
export async function loadSession(): Promise<Session | null> {
  try {
    const raw = Platform.OS === 'web' ? localStorage.getItem(KEY) : await SecureStore.getItemAsync(KEY);
    if (!raw) return null;
    const s = JSON.parse(raw);
    return s?.token && s?.user ? (s as Session) : null;
  } catch {
    return null;
  }
}

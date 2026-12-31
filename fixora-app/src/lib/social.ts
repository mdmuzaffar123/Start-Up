import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import { post, type AuthUser } from './auth';

const LATE_MS = 1500;

/** Open the page, and get the address it came back with (null if the person closed it). */
async function openAndReturn(url: string, back: string): Promise<string | null> {
  let heard: string | null = null;
  const listener = Linking.addEventListener('url', (e) => {
    if (e.url.startsWith(back)) heard = e.url;
  });
  try {
    const result = await WebBrowser.openAuthSessionAsync(url, back);
    if (result.type === 'success') return result.url;
    // On Android the app can come to the front, which looks like "closed", just before the address arrives.
    if (!heard) await new Promise((r) => setTimeout(r, LATE_MS));
    return heard;
  } finally {
    listener.remove();
  }
}

/**
 * Log in on Google's or Apple's own page. Returns null if the person closed it.
 * The page sends them back to the /social screen with a short-lived code, which only
 * works together with the key this app was given at the start.
 */
export async function socialLogin(provider: 'google' | 'apple'): Promise<{ token: string; user: AuthUser } | null> {
  const back = Linking.createURL('social');
  const { url, key } = await post<{ url: string; key: string }>('/auth/social/start', { provider, back });
  const returned = await openAndReturn(url, back);
  const code = returned && Linking.parse(returned).queryParams?.code;
  if (typeof code !== 'string') return null;
  const done = await post<{ access_token: string; user: AuthUser }>('/auth/social/finish', { code, key });
  return { token: done.access_token, user: done.user };
}

import { API_URL } from './api';
import { ApiError, request } from './client';

export type AuthUser = {
  id: number;
  /** Empty for someone who signed up by email and hasn't added a number. */
  phone: string;
  /** The email they can log in with. `email` is only where invoices go. */
  login_email: string;
  name: string;
  email: string;
  role: string;
};

/** Where a login code goes. The phone number is like +919876543210. */
export type Contact = { phone: string } | { email: string };

export type SentOtp = {
  /** The code itself, only from a development server that couldn't send it. */
  devCode: string | null;
  channel: 'whatsapp' | 'sms' | 'email' | 'screen';
  /** Whether asking again with `useSms` would help. */
  canUseSms: boolean;
};

export const post = <T>(path: string, body: object, token: string | null = null) => request<T>(token, 'POST', path, body);

/** Ask the backend to send a code. Throws ApiError; its status is 0 if the server can't be reached. */
export async function requestOtp(to: Contact, useSms = false): Promise<SentOtp> {
  const j = await post<any>('/auth/request-otp', { ...to, use_sms: useSms });
  return { devCode: j.dev_code ?? null, channel: j.channel, canUseSms: !!j.can_use_sms };
}

/** Log in with the code. */
export async function verifyOtp(to: Contact, code: string): Promise<{ token: string; user: AuthUser }> {
  const j = await post<{ access_token: string; user: AuthUser }>('/auth/verify-otp', { ...to, code });
  return { token: j.access_token, user: j.user };
}

/** Add a phone number or email to the account that is logged in. */
export const linkContact = (token: string, to: Contact, code: string) => post<AuthUser>('/auth/link', { ...to, code }, token);

export type LoginMethods = { email: boolean; google: boolean; apple: boolean };

/** Ways to log in, besides a phone number, that work on this server. */
export async function loginMethods(): Promise<LoginMethods> {
  const res = await fetch(`${API_URL}/auth/methods`);
  if (!res.ok) throw new Error(`auth/methods failed (${res.status})`);
  return res.json();
}

/**
 * Look up the user a token belongs to. Returns null if the server rejects the
 * token (expired / user deleted); throws if the server can't be reached.
 */
export async function fetchMe(token: string, timeoutMs = 20000): Promise<AuthUser | null> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(`${API_URL}/auth/me`, {
      headers: { Authorization: `Bearer ${token}` },
      signal: ctrl.signal,
    });
    if (res.status === 401) return null;
    if (!res.ok) throw new Error(`auth/me failed (${res.status})`);
    return (await res.json()) as AuthUser;
  } finally {
    clearTimeout(timer);
  }
}

/** "+919876543210" -> "+91 98765 43210" */
export function formatPhone(e164: string): string {
  return e164 && '+91 ' + e164.replace('+91', '').replace(/(\d{5})(\d{5})/, '$1 $2');
}

export const contactText = (to: Contact) => ('phone' in to ? formatPhone(to.phone) : to.email);

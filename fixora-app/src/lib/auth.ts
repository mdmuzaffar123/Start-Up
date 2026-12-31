import { API_URL } from './api';
import { ApiError } from './client';

export type AuthUser = {
  id: number;
  phone: string;
  name: string;
  email: string;
  role: string;
};

export type SentOtp = {
  /** The code itself, only from a development server that couldn't send it. */
  devCode: string | null;
  channel: 'whatsapp' | 'sms' | 'screen';
  /** Whether asking again with `useSms` would help. */
  canUseSms: boolean;
};

/** Ask the backend to send an OTP. Throws ApiError if the server says no. */
export async function requestOtp(phone: string, useSms = false): Promise<SentOtp> {
  const res = await fetch(`${API_URL}/auth/request-otp`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ phone, use_sms: useSms }),
  });
  const j = await res.json().catch(() => null);
  if (!res.ok || !j) {
    throw new ApiError(typeof j?.detail === 'string' ? j.detail : "Couldn't send the code. Please try again.", res.status);
  }
  return { devCode: j.dev_code ?? null, channel: j.channel, canUseSms: !!j.can_use_sms };
}

/** Verify the code. Returns a JWT + the user on success; throws with .status on failure. */
export async function verifyOtp(
  phone: string,
  code: string
): Promise<{ token: string; user: AuthUser }> {
  const res = await fetch(`${API_URL}/auth/verify-otp`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ phone, code }),
  });
  if (!res.ok) {
    let msg = 'Invalid or expired code';
    try {
      const j = await res.json();
      if (j?.detail) msg = typeof j.detail === 'string' ? j.detail : msg;
    } catch {}
    const err = new Error(msg) as Error & { status?: number };
    err.status = res.status;
    throw err;
  }
  const j = await res.json();
  return { token: j.access_token as string, user: j.user as AuthUser };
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
  return '+91 ' + e164.replace('+91', '').replace(/(\d{5})(\d{5})/, '$1 $2');
}

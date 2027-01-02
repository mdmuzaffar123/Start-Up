import { API_URL } from './api';

/** `status` is the HTTP status, or 0 if the server couldn't be reached. */
export class ApiError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

/** A request as the logged-in user, or as nobody (null). Throws ApiError with a message fit to show. */
export async function request<T>(
  token: string | null,
  method: 'GET' | 'POST' | 'PATCH' | 'DELETE',
  path: string,
  body?: object
): Promise<T> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 70000); // a free server sleeps when nobody uses it, and takes up to a minute to wake
  try {
    const res = await fetch(API_URL + path, {
      method,
      headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) },
      body: body && JSON.stringify(body),
      signal: ctrl.signal,
    });
    const json = await res.json().catch(() => null);
    if (res.ok) return json as T;
    // Validation errors come back as a list; those aren't readable to a customer.
    const detail = typeof json?.detail === 'string' ? json.detail : 'Something went wrong. Please check the details and try again.';
    throw new ApiError(detail, res.status);
  } catch (e) {
    if (e instanceof ApiError) throw e;
    throw new ApiError("Couldn't reach Fixora. Check your connection and try again.", 0);
  } finally {
    clearTimeout(timer);
  }
}

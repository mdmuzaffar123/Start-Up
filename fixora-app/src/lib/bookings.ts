import { API_URL } from './api';
import type { Slot } from './slots';

export type BookingStatus = 'confirmed' | 'assigned' | 'on_the_way' | 'in_progress' | 'completed' | 'cancelled';
export type PaymentMethod = 'later' | 'upi' | 'card' | 'wallet';

export type BookingItem = { serviceId: string; name: string; package: string | null; price: number; qty: number };

export type Booking = Slot & {
  code: string;
  status: BookingStatus;
  /** When each status was reached (ISO time). */
  history: Partial<Record<BookingStatus, string>>;
  items: BookingItem[];
  contactName: string;
  phone: string;
  address: string;
  paymentMethod: PaymentMethod;
  paymentStatus: string;
  coupon: string | null;
  itemTotal: number;
  visitFee: number;
  discount: number;
  tax: number;
  methodDiscount: number;
  total: number;
  proName: string | null;
  startOtp: string;
  rating: number | null;
};

export type NewBooking = Slot & {
  items: { serviceId: string; package: string | null; qty: number }[];
  contactName: string;
  address: string;
  paymentMethod: PaymentMethod;
  coupon: string | null;
  expectedTotal: number;
  /** Same value on a retry, so the server never books twice. */
  clientRef: string;
};

/** `status` is the HTTP status, or 0 if the server couldn't be reached. */
export class ApiError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

async function call<T>(token: string, path: string, body?: object): Promise<T> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 15000);
  try {
    const res = await fetch(`${API_URL}/bookings${path}`, {
      method: body ? 'POST' : 'GET',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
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

export const bookingsApi = {
  list: (token: string) => call<Booking[]>(token, ''),
  create: (token: string, b: NewBooking) => call<Booking>(token, '', b),
  cancel: (token: string, code: string) => call<Booking>(token, `/${code}/cancel`, {}),
  reschedule: (token: string, code: string, slot: Slot) => call<Booking>(token, `/${code}/reschedule`, slot),
  rate: (token: string, code: string, r: { rating: number; tags: string[]; review: string }) =>
    call<Booking>(token, `/${code}/rate`, r),
  /** Development only: stands in for the partner app moving the job along. */
  devAdvance: (token: string, code: string) => call<Booking>(token, `/${code}/dev-advance`, {}),
};

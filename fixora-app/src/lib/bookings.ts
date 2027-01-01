import { request } from './client';
import type { Slot } from './slots';

export type BookingStatus = 'confirmed' | 'assigned' | 'on_the_way' | 'in_progress' | 'completed' | 'cancelled';
export type PaymentMethod = 'later' | 'online' | 'wallet';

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
  /** paid: online or from the wallet. collected: the professional was paid by hand. */
  paymentStatus: 'due' | 'paid' | 'collected' | 'refunded';
  coupon: string | null;
  itemTotal: number;
  visitFee: number;
  discount: number;
  tax: number;
  /** As it was when they booked. */
  gstPercent: number;
  methodDiscount: number;
  total: number;
  tip: number;
  /** Where the visit is, if the address was found on the map. */
  lat: number | null;
  lng: number | null;
  proName: string | null;
  /** Only while the job is on. */
  proPhone: string | null;
  /** Only while they are on the way and their phone is sharing it. */
  proLocation: { lat: number; lng: number; distanceKm: number | null; etaMinutes: number | null } | null;
  startOtp: string;
  rating: number | null;
};

export type NewBooking = Slot & {
  items: { serviceId: string; package: string | null; qty: number }[];
  contactName: string;
  addressId: number;
  paymentMethod: PaymentMethod;
  coupon: string | null;
  expectedTotal: number;
  /** Same value on a retry, so the server never books twice. */
  clientRef: string;
};

const call = <T>(token: string, path: string, body?: object) =>
  request<T>(token, body ? 'POST' : 'GET', `/bookings${path}`, body);

export const bookingsApi = {
  list: (token: string) => call<Booking[]>(token, ''),
  create: (token: string, b: NewBooking) => call<Booking>(token, '', b),
  cancel: (token: string, code: string) => call<Booking>(token, `/${code}/cancel`, {}),
  reschedule: (token: string, code: string, slot: Slot) => call<Booking>(token, `/${code}/reschedule`, slot),
  rate: (token: string, code: string, r: { rating: number; tags: string[]; review: string }) =>
    call<Booking>(token, `/${code}/rate`, r),
};

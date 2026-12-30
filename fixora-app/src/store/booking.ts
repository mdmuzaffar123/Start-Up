import { create } from 'zustand';
import { ApiError, bookingsApi, type Booking, type NewBooking } from '@/lib/bookings';
import type { Slot } from '@/lib/slots';
import { useAuth } from '@/store/auth';

type BookingState = {
  /** The logged-in user's bookings; null until first loaded. */
  bookings: Booking[] | null;
  /** Why the last refresh failed, if it did. */
  error: string | null;
  refresh: () => Promise<void>;
  place: (b: NewBooking) => Promise<Booking>;
  cancel: (code: string) => Promise<Booking>;
  reschedule: (code: string, slot: Slot) => Promise<Booking>;
  rate: (code: string, r: { rating: number; tags: string[]; review: string }) => Promise<Booking>;
  devAdvance: (code: string) => Promise<Booking>;
  /** Forget everything, on log out. */
  reset: () => void;
};

/** True when there is a real login. The offline demo has no account to book with. */
export const canBook = () => !!useAuth.getState().token && !useAuth.getState().offline;

/** Run a request as the current user. A rejected token logs them out. */
async function asUser<T>(run: (token: string) => Promise<T>): Promise<T> {
  const token = useAuth.getState().token;
  if (!token || !canBook()) throw new ApiError('Please log in first.', 401);
  try {
    return await run(token);
  } catch (e) {
    if (e instanceof ApiError && e.status === 401 && useAuth.getState().token === token) {
      useAuth.getState().signOut();
    }
    throw e;
  }
}

export const useBooking = create<BookingState>((set, get) => {
  /** Run a change, then put the server's version of the booking in the list. */
  const change = async (run: (token: string) => Promise<Booking>) => {
    const b = await asUser(run);
    const others = (get().bookings ?? []).filter((x) => x.code !== b.code);
    set({ bookings: [b, ...others] });
    return b;
  };

  return {
    bookings: null,
    error: null,
    refresh: async () => {
      if (!canBook()) return;
      const token = useAuth.getState().token;
      const before = get().bookings;
      try {
        const bookings = await asUser(bookingsApi.list);
        // Drop the answer if the user changed, or something newer landed meanwhile.
        if (useAuth.getState().token === token && get().bookings === before) set({ bookings, error: null });
      } catch (e) {
        if (useAuth.getState().token === token) set({ error: (e as Error).message });
      }
    },
    place: (b) => change((t) => bookingsApi.create(t, b)),
    cancel: (code) => change((t) => bookingsApi.cancel(t, code)),
    reschedule: (code, slot) => change((t) => bookingsApi.reschedule(t, code, slot)),
    rate: (code, r) => change((t) => bookingsApi.rate(t, code, r)),
    devAdvance: (code) => change((t) => bookingsApi.devAdvance(t, code)),
    reset: () => set({ bookings: null, error: null }),
  };
});

const slotKey = (b: Booking) => `${b.date} ${b.time}`;
const isDone = (b: Booking) => b.status === 'completed' || b.status === 'cancelled';

/** Split for the My bookings tabs: soonest upcoming first, latest finished first. */
export function groupBookings(all: Booking[]) {
  const latestFirst = [...all].sort((a, b) => slotKey(b).localeCompare(slotKey(a)));
  return {
    upcoming: latestFirst.filter((b) => !isDone(b)).reverse(),
    completed: latestFirst.filter((b) => b.status === 'completed'),
    cancelled: latestFirst.filter((b) => b.status === 'cancelled'),
  };
}

/** The job to show in the floating bar: one under way, else the next visit. */
export function activeBooking(all: Booking[] | null): Booking | null {
  const { upcoming } = groupBookings(all ?? []);
  return upcoming.find((b) => b.status === 'in_progress' || b.status === 'on_the_way') ?? upcoming[0] ?? null;
}

/** "AC service & gas refill" or "Deep cleaning — 2 BHK + 1 more" */
export function bookingTitle(b: Booking): string {
  const extra = b.items.length - 1;
  return b.items[0].name + (extra > 0 ? ` + ${extra} more` : '');
}

/** The customer can still cancel or move it (the server enforces this too). */
export const isChangeable = (b: Booking) => b.status === 'confirmed' || b.status === 'assigned';

export const PAYMENT_LABEL = { later: 'Pay after service', upi: 'UPI', card: 'Card', wallet: 'Fixora wallet' } as const;

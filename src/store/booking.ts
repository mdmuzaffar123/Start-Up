import { create } from 'zustand';
import type { IconName } from '@/components/Icon';

export type ActiveBooking = {
  id: string;
  pro: string;
  service: string;
  etaMin: number;
  icon: IconName;
};

type BookingState = {
  active: ActiveBooking | null;
  /** Begin tracking a live job (e.g. right after checkout). */
  start: (b: ActiveBooking) => void;
  /** Clear the live job once it's finished (e.g. after rating). */
  finish: () => void;
};

export const useBooking = create<BookingState>((set) => ({
  // No live job by default — the bar only appears after the user books something.
  active: null,
  start: (b) => set({ active: b }),
  finish: () => set({ active: null }),
}));

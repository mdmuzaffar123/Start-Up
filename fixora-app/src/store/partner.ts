import { useCallback, useState } from 'react';
import { create } from 'zustand';
import { useFocusEffect } from 'expo-router';
import { request } from '@/lib/client';
import { currentPoint } from '@/lib/location';
import type { BookingItem, BookingStatus } from '@/lib/bookings';
import type { Slot } from '@/lib/slots';
import { asUser, isLoggedIn, useAuth } from '@/store/auth';

export type Partner = {
  name: string;
  phone: string;
  trades: string[];
  experienceYears: number;
  pincode: string;
  status: 'pending' | 'approved' | 'rejected';
  online: boolean;
};

export type Registration = Pick<Partner, 'name' | 'trades' | 'experienceYears' | 'pincode'> & {
  aadhaarLast4: string;
  consent: true;
};

/** A job anyone can take: no customer details yet. */
export type OpenJob = Slot & { code: string; area: string; items: BookingItem[]; payout: number; distanceKm: number | null };

export type MyJob = OpenJob & {
  status: BookingStatus;
  history: Partial<Record<BookingStatus, string>>;
  total: number;
  paymentStatus: 'due' | 'paid' | 'collected' | 'refunded';
  tip: number;
  rating: number | null;
  /** What this professional gave the customer. */
  customerRating: number | null;
  /** These are null once the job is over. */
  customerName: string | null;
  customerPhone: string | null;
  address: string | null;
  lat: number | null;
  lng: number | null;
};

export type Earnings = {
  today: number;
  week: number;
  weekJobs: number;
  days: { date: string; amount: number }[];
  allTime: number;
  jobsDone: number;
  rating: number | null;
  collected: number;
  /** Negative when Fixora owes the worker. */
  owedToFixora: number;
};

type PartnerState = {
  /** undefined: not loaded yet. null: not registered as a professional. */
  me: Partner | null | undefined;
  open: OpenJob[];
  mine: MyJob[];
  earnings: Earnings | null;
  error: string | null;
  refresh: () => Promise<void>;
  register: (r: Registration) => Promise<void>;
  setOnline: (online: boolean) => Promise<void>;
  accept: (code: string) => Promise<void>;
  release: (code: string) => Promise<void>;
  setOff: (code: string) => Promise<void>;
  start: (code: string, startCode: string) => Promise<void>;
  complete: (code: string, paymentCollected: boolean) => Promise<void>;
  rateCustomer: (code: string, rating: number) => Promise<void>;
  /** Development servers only: skip the wait for approval. */
  devApprove: () => Promise<void>;
  reset: () => void;
};

const EMPTY = { me: undefined, open: [], mine: [], earnings: null, error: null };

const get_ = <T>(path: string) => asUser((t) => request<T>(t, 'GET', `/partner${path}`));
const post = <T>(path: string, body?: object) => asUser((t) => request<T>(t, 'POST', `/partner${path}`, body));

export const usePartner = create<PartnerState>((set, get) => {
  /** Do something, then reload, whether it worked or not: a refusal means our list was stale. */
  const act = async (path: string, body?: object) => {
    try {
      await post(path, body);
    } finally {
      await get().refresh();
    }
  };
  const job = (code: string, action: string, body?: object) => act(`/jobs/${code}/${action}`, body);

  return {
    ...EMPTY,
    refresh: async () => {
      if (!isLoggedIn()) return;
      const token = useAuth.getState().token;
      const isCurrent = () => useAuth.getState().token === token;
      try {
        const me = await get_<Partner | null>('/me');
        if (me?.status !== 'approved') {
          if (isCurrent()) set({ ...EMPTY, me });
          return;
        }
        const [jobs, earnings] = await Promise.all([
          get_<{ open: OpenJob[]; mine: MyJob[] }>('/jobs'),
          get_<Earnings>('/earnings'),
        ]);
        if (isCurrent()) set({ me, ...jobs, earnings, error: null });
      } catch (e) {
        if (isCurrent()) set({ error: (e as Error).message });
      }
    },
    register: async (r) => set({ me: await post<Partner>('/register', r) }),
    setOnline: (online) => act('/online', { online }),
    accept: (code) => job(code, 'accept'),
    release: (code) => job(code, 'release'),
    setOff: (code) => job(code, 'set-off'),
    start: (code, startCode) => job(code, 'start', { startCode }),
    complete: (code, paymentCollected) => job(code, 'complete', { paymentCollected }),
    rateCustomer: (code, rating) => job(code, 'rate-customer', { rating }),
    devApprove: () => act('/dev-approve'),
    reset: () => set(EMPTY),
  };
});

const REFRESH_MS = 15000;

/** Keep jobs up to date while a partner screen is in front. */
export function usePartnerRefresh() {
  useFocusEffect(
    useCallback(() => {
      const { refresh } = usePartner.getState();
      refresh();
      const id = setInterval(refresh, REFRESH_MS);
      return () => clearInterval(id);
    }, [])
  );
}

const SHARE_MS = 20000;

/**
 * Send this phone's position while a partner screen is in front and `on` is true.
 * Returns why it isn't working, if it isn't. (With the app in the background,
 * sharing pauses: that needs a store build of the app, not Expo Go.)
 */
export function useShareLocation(on: boolean): string | null {
  const [problem, setProblem] = useState<string | null>(null);
  useFocusEffect(
    useCallback(() => {
      if (!on) return;
      let stop = false;
      let sent = false;
      let timer: ReturnType<typeof setTimeout>;
      const send = async () => {
        try {
          await post('/location', await currentPoint());
          if (!stop) setProblem(null);
          // Jobs can only show how far away they are once we know where the worker is.
          if (!sent) usePartner.getState().refresh();
          sent = true;
        } catch (e) {
          if (!stop) setProblem((e as Error).message);
        }
        if (!stop) timer = setTimeout(send, SHARE_MS);
      };
      send();
      return () => {
        stop = true;
        clearTimeout(timer);
      };
    }, [on])
  );
  return on ? problem : null;
}

export const jobTitle = (items: BookingItem[]) =>
  items.map((i) => (i.qty > 1 ? `${i.qty} × ${i.name}` : i.name)).join(', ');

export const isActiveJob = (j: MyJob) => ['assigned', 'on_the_way', 'in_progress'].includes(j.status);

/** Accepted jobs still to do: the one under way first, then by time. */
export function jobsToDo(mine: MyJob[]): MyJob[] {
  const rank = (j: MyJob) => (j.status === 'assigned' ? 1 : 0);
  return mine
    .filter(isActiveJob)
    .sort((a, b) => rank(a) - rank(b) || `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`));
}

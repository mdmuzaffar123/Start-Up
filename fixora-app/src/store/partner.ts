import { useCallback } from 'react';
import { create } from 'zustand';
import { useFocusEffect } from 'expo-router';
import { request } from '@/lib/client';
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
export type OpenJob = Slot & { code: string; area: string; items: BookingItem[]; payout: number };

export type MyJob = OpenJob & {
  status: BookingStatus;
  history: Partial<Record<BookingStatus, string>>;
  total: number;
  paymentStatus: 'due' | 'collected';
  rating: number | null;
  /** These three are null once the job is over. */
  customerName: string | null;
  customerPhone: string | null;
  address: string | null;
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

import { useCallback } from 'react';
import { create } from 'zustand';
import { useFocusEffect } from 'expo-router';
import { request } from '@/lib/client';
import { asUser, isLoggedIn, useAuth } from '@/store/auth';

export type Account = {
  wallet: number;
  entries: { amount: number; label: string; createdAt: string }[];
  /** null when not a Plus member. */
  plusUntil: string | null;
  plusPlans: { id: '3m' | '12m'; days: number; price: number }[];
  referral: { code: string; reward: number; joined: number; earned: number; canEnterCode: boolean };
  unread: number;
  onlinePayments: boolean;
  /** Payments are only pretend: no real money moves. */
  testPayments: boolean;
  onlineCashback: number;
};

type AccountState = {
  /** Wallet, membership, referrals and unread count; null until loaded. */
  account: Account | null;
  error: string | null;
  refresh: () => Promise<void>;
  enterReferral: (code: string) => Promise<void>;
  reset: () => void;
};

export const useAccount = create<AccountState>((set) => ({
  account: null,
  error: null,
  refresh: async () => {
    if (!isLoggedIn()) return;
    const token = useAuth.getState().token;
    const isCurrent = () => useAuth.getState().token === token;
    try {
      const account = await asUser((t) => request<Account>(t, 'GET', '/account'));
      if (isCurrent()) set({ account, error: null });
    } catch (e) {
      if (isCurrent()) set({ error: (e as Error).message });
    }
  },
  enterReferral: async (code) => set({ account: await asUser((t) => request<Account>(t, 'POST', '/account/referral', { code })) }),
  reset: () => set({ account: null, error: null }),
}));

/** Reload each time a screen that shows this data comes to the front. */
export function useAccountRefresh() {
  useFocusEffect(useCallback(() => { useAccount.getState().refresh(); }, []));
}

export const useIsPlus = () => useAccount((s) => !!s.account?.plusUntil);

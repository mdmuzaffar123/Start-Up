import { useCallback } from 'react';
import { create } from 'zustand';
import { useFocusEffect } from 'expo-router';
import { ApiError, request } from '@/lib/client';
import { notify } from '@/lib/dialog';
import { inr } from '@/lib/money';
import { asUser, isLoggedIn, useAuth } from '@/store/auth';
import { couponOff, couponSpend, useCart, type CartLine, type Coupon } from '@/store/cart';
import { useCatalog } from '@/store/catalog';

const ask = <T,>(path: string) => (isLoggedIn() ? asUser((t) => request<T>(t, 'GET', path)) : request<T>(null, 'GET', path));

/** A code the customer typed. Throws the reason if they can't use it. */
export const checkCoupon = (code: string) => ask<Coupon>(`/coupons/${encodeURIComponent(code.trim())}`);

type CouponsState = {
  /** The offers this customer can use now; null until we know. */
  list: Coupon[] | null;
  refresh: () => Promise<void>;
};

export const useCoupons = create<CouponsState>((set) => ({
  list: null,
  refresh: async () => {
    try {
      const list = await ask<Coupon[]>('/coupons');
      set({ list });
      // The one in the cart may have changed or ended, or turn out to be used before, after logging in.
      const { coupon, applyCoupon } = useCart.getState();
      if (!coupon) return;
      const now = list.find((c) => c.code === coupon.code) ?? (await checkCoupon(coupon.code));
      if (useCart.getState().coupon === coupon) applyCoupon(now);
    } catch (e) {
      if (!(e instanceof ApiError) || e.status !== 400) return; // no connection: keep what we have
      useCart.getState().applyCoupon(null);
      notify('Your coupon was removed', `${e.message}.`);
    }
  },
}));

/** Keeps the offers fresh whenever the screen comes back, and after logging in or out. */
export function useCouponsRefresh() {
  const token = useAuth((s) => s.token);
  useFocusEffect(useCallback(() => void useCoupons.getState().refresh(), [token]));
}

/** What is missing before the coupon takes something off this cart. */
export function couponNeeds(coupon: Coupon, lines: CartLine[]): string | null {
  if (couponOff(coupon, lines) > 0) return null;
  const spend = couponSpend(coupon, lines);
  const only = useCatalog.getState().categories.find((c) => c.slug === coupon.categorySlug)?.label;
  if (only && !spend) return `Only for ${only}`;
  return `Add ${inr(coupon.minSpend - spend)} more${only ? ` from ${only}` : ''} to use it`;
}

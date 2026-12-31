import { create } from 'zustand';
import { request } from '@/lib/client';
import { asUser, isLoggedIn } from '@/store/auth';

export type NewAddress = { label: string; line: string; area: string; pincode: string; lat: number | null; lng: number | null };
export type Address = NewAddress & { id: number; isDefault: boolean };

type AddressState = {
  /** The user's saved addresses, newest first; null until loaded. */
  list: Address[] | null;
  error: string | null;
  refresh: () => Promise<void>;
  /** Saves it and makes it the one to use. */
  add: (a: NewAddress) => Promise<void>;
  choose: (id: number) => Promise<void>;
  remove: (id: number) => Promise<void>;
  reset: () => void;
};

export const useAddresses = create<AddressState>((set, get) => ({
  list: null,
  error: null,
  refresh: async () => {
    if (!isLoggedIn()) return;
    try {
      set({ list: await asUser((t) => request<Address[]>(t, 'GET', '/addresses')), error: null });
    } catch (e) {
      set({ error: (e as Error).message });
    }
  },
  add: async (a) => {
    await asUser((t) => request<Address>(t, 'POST', '/addresses', a));
    await get().refresh();
  },
  choose: async (id) => {
    await asUser((t) => request<Address>(t, 'POST', `/addresses/${id}/default`));
    await get().refresh();
  },
  remove: async (id) => {
    await asUser((t) => request<null>(t, 'DELETE', `/addresses/${id}`));
    await get().refresh();
  },
  reset: () => set({ list: null, error: null }),
}));

/** The address visits go to. */
export const useDefaultAddress = () => useAddresses((s) => s.list?.find((a) => a.isDefault) ?? null);

export const addressText = (a: Address) => `${a.line}, ${a.area} ${a.pincode}`;

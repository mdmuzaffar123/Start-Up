import { create } from 'zustand';
import { useCatalog } from '@/store/catalog';
import { GST_RATE, VISIT_FEE } from '@/lib/money';

export type CartLine = { id: string; qty: number };

type CartState = {
  lines: CartLine[];
  coupon: string | null;
  isPlus: boolean;
  add: (id: string) => void;
  setQty: (id: string, qty: number) => void;
  remove: (id: string) => void;
  applyCoupon: (code: string | null) => void;
  clear: () => void;
};

export const useCart = create<CartState>((set) => ({
  lines: [
    { id: 'deep-2bhk', qty: 1 },
    { id: 'bathroom', qty: 2 },
  ],
  coupon: 'FIXORA20',
  isPlus: true,
  add: (id) =>
    set((s) => {
      const found = s.lines.find((l) => l.id === id);
      if (found) return { lines: s.lines.map((l) => (l.id === id ? { ...l, qty: l.qty + 1 } : l)) };
      return { lines: [...s.lines, { id, qty: 1 }] };
    }),
  setQty: (id, qty) =>
    set((s) => ({
      lines: s.lines
        .map((l) => (l.id === id ? { ...l, qty: Math.max(0, qty) } : l))
        .filter((l) => l.qty > 0),
    })),
  remove: (id) => set((s) => ({ lines: s.lines.filter((l) => l.id !== id) })),
  applyCoupon: (code) => set({ coupon: code }),
  clear: () => set({ lines: [], coupon: null }),
}));

export type Bill = {
  count: number;
  itemTotal: number;
  visitFee: number;
  discount: number;
  tax: number;
  total: number;
};

/** Pure bill computation — the single place pricing is decided. */
export function computeBill(lines: CartLine[], coupon: string | null, isPlus: boolean): Bill {
  let itemTotal = 0;
  let count = 0;
  for (const line of lines) {
    const svc = useCatalog.getState().serviceById(line.id);
    if (!svc) continue;
    itemTotal += svc.price * line.qty;
    count += line.qty;
  }
  const visitFee = isPlus || itemTotal === 0 ? 0 : VISIT_FEE;
  const discount = coupon === 'FIXORA20' ? Math.min(400, Math.round(itemTotal * 0.2)) : 0;
  const taxable = itemTotal + visitFee - discount;
  const tax = Math.round(Math.max(0, taxable) * GST_RATE);
  return { count, itemTotal, visitFee, discount, tax, total: Math.max(0, taxable + tax) };
}

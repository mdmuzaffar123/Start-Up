import { create } from 'zustand';
import { useCatalog } from '@/store/catalog';
import { notify } from '@/lib/dialog';
import { GST_PERCENT, VISIT_FEE } from '@/lib/money';

/** `pkg` is the chosen package's name, or null for a service without packages. */
export type CartLine = { id: string; pkg: string | null; qty: number };

type CartState = {
  lines: CartLine[];
  coupon: string | null;
  /** Adds the service's first package unless one is given. */
  add: (id: string, pkg?: string) => void;
  setQty: (line: CartLine, qty: number) => void;
  applyCoupon: (code: string | null) => void;
  clear: () => void;
};

/** The server's limit per service. */
const MAX_QTY = 20;

const sameLine = (a: CartLine, b: CartLine) => a.id === b.id && a.pkg === b.pkg;

/** Price of one unit: the chosen package's, else the service's. */
export function linePrice(line: CartLine): number {
  const { serviceById, packagesFor } = useCatalog.getState();
  const pkg = packagesFor(line.id).find((p) => p.name === line.pkg);
  return pkg?.price ?? serviceById(line.id)?.price ?? 0;
}

export const useCart = create<CartState>((set) => ({
  lines: [],
  coupon: null,
  add: (id, pkg) =>
    set((s) => {
      const line = { id, pkg: pkg ?? useCatalog.getState().packagesFor(id)[0]?.name ?? null, qty: 1 };
      if (!s.lines.some((l) => sameLine(l, line))) return { lines: [...s.lines, line] };
      return { lines: s.lines.map((l) => (sameLine(l, line) ? { ...l, qty: Math.min(MAX_QTY, l.qty + 1) } : l)) };
    }),
  setQty: (line, qty) =>
    set((s) => ({
      lines: s.lines
        .map((l) => (sameLine(l, line) ? { ...l, qty: Math.min(MAX_QTY, qty) } : l))
        .filter((l) => l.qty > 0),
    })),
  applyCoupon: (code) => set({ coupon: code }),
  clear: () => set({ lines: [], coupon: null }),
}));

// Something in the cart may stop being offered while the app is open.
useCatalog.subscribe(({ serviceById, packagesFor }) => {
  const { lines } = useCart.getState();
  const left = lines.filter((l) => serviceById(l.id) && (packagesFor(l.id).length ? packagesFor(l.id).some((p) => p.name === l.pkg) : l.pkg === null));
  if (left.length === lines.length) return;
  useCart.setState({ lines: left });
  notify('Your cart changed', 'Something in it is no longer available, so we took it out.');
});

export type Bill = {
  count: number;
  itemTotal: number;
  visitFee: number;
  couponDiscount: number;
  plusDiscount: number;
  tax: number;
  total: number;
};

/**
 * Previews the bill. The server decides the real price (`app/services/pricing.py`)
 * and refuses the booking if this differs, so keep the two in step.
 */
export function computeBill(lines: CartLine[], coupon: string | null, isPlus: boolean): Bill {
  let itemTotal = 0;
  let count = 0;
  for (const line of lines) {
    if (!useCatalog.getState().serviceById(line.id)) continue;
    itemTotal += linePrice(line) * line.qty;
    count += line.qty;
  }
  const visitFee = isPlus || itemTotal === 0 ? 0 : VISIT_FEE;
  const couponDiscount = coupon === 'FIXORA20' ? Math.min(400, Math.round((itemTotal * 20) / 100)) : 0;
  const plusDiscount = isPlus ? Math.min(400, Math.round((itemTotal * 10) / 100)) : 0;
  const taxable = itemTotal + visitFee - couponDiscount - plusDiscount;
  const tax = Math.round((Math.max(0, taxable) * GST_PERCENT) / 100);
  return { count, itemTotal, visitFee, couponDiscount, plusDiscount, tax, total: Math.max(0, taxable + tax) };
}

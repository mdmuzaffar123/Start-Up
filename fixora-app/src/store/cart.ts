import { create } from 'zustand';
import { useIsPlus } from '@/store/account';
import { useCatalog } from '@/store/catalog';
import { notify } from '@/lib/dialog';

/** `pkg` is the chosen package's name, or null for a service without packages. */
export type CartLine = { id: string; pkg: string | null; qty: number };

/** A discount code, as the server describes it. */
export type Coupon = {
  code: string;
  title: string;
  detail: string;
  /** Either a percentage, with an optional most, or an amount. */
  percent: number | null;
  maxOff: number | null;
  amount: number | null;
  /** On services of the category, if it is only for one. */
  minSpend: number;
  categorySlug: string | null;
};

type CartState = {
  lines: CartLine[];
  coupon: Coupon | null;
  /** Adds the service's first package unless one is given. */
  add: (id: string, pkg?: string) => void;
  setQty: (line: CartLine, qty: number) => void;
  applyCoupon: (coupon: Coupon | null) => void;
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
  applyCoupon: (coupon) => set({ coupon }),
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

const percent = (amount: number, pct: number) => Math.round((amount * pct) / 100);

/** How much of the cart a coupon counts. */
export const couponSpend = (coupon: Coupon, lines: CartLine[]) =>
  lines
    .filter((l) => !coupon.categorySlug || useCatalog.getState().serviceById(l.id)?.categorySlug === coupon.categorySlug)
    .reduce((sum, l) => sum + linePrice(l) * l.qty, 0);

export function couponOff(coupon: Coupon, lines: CartLine[]): number {
  const spend = couponSpend(coupon, lines);
  if (spend < coupon.minSpend) return 0;
  return coupon.percent ? Math.min(percent(spend, coupon.percent), coupon.maxOff ?? spend) : Math.min(coupon.amount ?? 0, spend);
}

/**
 * Previews the bill. The server decides the real price (`app/services/pricing.py` and `coupons.py`)
 * and refuses the booking if this differs, so keep the two in step.
 */
function computeBill(lines: CartLine[], coupon: Coupon | null, isPlus: boolean): Bill {
  const { rules, serviceById } = useCatalog.getState();
  let itemTotal = 0;
  let count = 0;
  for (const line of lines) {
    if (!serviceById(line.id)) continue;
    itemTotal += linePrice(line) * line.qty;
    count += line.qty;
  }
  const visitFee = isPlus || itemTotal === 0 ? 0 : rules.visitFee;
  const most = Math.max(0, itemTotal + visitFee - 1); // at least ₹1 is left to pay
  const couponDiscount = coupon ? Math.min(couponOff(coupon, lines), most) : 0;
  const plusDiscount = isPlus ? Math.min(rules.plusMax, percent(itemTotal, rules.plusPercent), most - couponDiscount) : 0;
  const taxable = itemTotal + visitFee - couponDiscount - plusDiscount;
  const tax = percent(taxable, rules.gstPercent);
  return { count, itemTotal, visitFee, couponDiscount, plusDiscount, tax, total: taxable + tax };
}

/** The cart's bill. Follows the server's prices and fees when they change while the screen is open. */
export function useBill(): Bill {
  const { lines, coupon } = useCart();
  useCatalog();
  return computeBill(lines, coupon, useIsPlus());
}

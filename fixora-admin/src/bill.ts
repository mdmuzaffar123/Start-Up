import type { AdminOffer, Rules } from './types';

/** The same sums as fixora-backend/app/services/pricing.py, for someone without Plus. */
export function split(price: number, r: Rules, couponOff = 0) {
  const percent = (n: number, p: number) => Math.floor((n * p + 50) / 100);
  const off = Math.min(couponOff, price + r.visitFee - 1);
  const workers = price - percent(price, r.platformFeePercent);
  const taxable = price + r.visitFee - off;
  const gst = percent(taxable, r.gstPercent);
  return { total: taxable + gst, off, income: taxable - workers, workers, gst };
}

type Terms = Pick<AdminOffer, 'percent' | 'maxOff' | 'amount' | 'minSpend'>;
/** What an offer takes off one service; 0 when the order is too small for it. */
export function offerOff(o: Terms, price: number) {
  if (price < o.minSpend) return 0;
  return o.percent ? Math.min(Math.floor((price * o.percent + 50) / 100), o.maxOff ?? price) : Math.min(o.amount ?? 0, price);
}

/** Indian-format currency, e.g. 249999 -> "₹2,49,999". */
export function inr(paisaFreeAmount: number): string {
  return '₹' + Math.round(paisaFreeAmount).toLocaleString('en-IN');
}

/** Short form for charts and tiles, e.g. 1840 -> "₹1.8k". */
export function inrShort(amount: number): string {
  if (amount === 0) return '—';
  if (amount < 1000) return '₹' + amount;
  return '₹' + (amount / 1000).toFixed(1) + 'k';
}

/** GST applied to the taxable value of a booking. */
export const GST_PERCENT = 18;

/** Convenience / visit fee, waived for Fixora Plus members. */
export const VISIT_FEE = 49;

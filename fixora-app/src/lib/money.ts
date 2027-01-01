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

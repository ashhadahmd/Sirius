/** 132000 → "132,000". */
export function formatAmount(amount: number): string {
  return Math.round(amount).toLocaleString('en-US');
}

/** 92.307 → "92.3"; whole numbers drop the decimal. */
export function formatPercent(value: number): string {
  const rounded = Math.round(value * 10) / 10;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
}

/** Pure helpers (safe to use in the browser too). */
export type PriceRules = { weekday: Record<number, number>; dates: Record<string, number> };
export const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
/** Percentage change for a date (a specific date beats the weekday rule). */
export function pctFor(r: PriceRules, date: string | null | undefined): number {
  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return 0;
  if (date in r.dates) return r.dates[date];
  return r.weekday[new Date(date + 'T12:00:00').getDay()] ?? 0;
}
export const adjust = (amount: number, pct: number) => Math.round((amount * (100 + pct)) / 100);
export const pctLabel = (pct: number) => (pct > 0 ? `+${pct}%` : `${pct}%`);

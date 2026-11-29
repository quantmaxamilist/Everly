import { db } from './db';
import type { PriceRules } from './pricecalc';
export * from './pricecalc';

/**
 * Day prices: suppliers can charge more or less on certain weekdays (e.g. +20% Saturdays)
 * or on specific dates (e.g. +30% New Year's Eve, −15% a quiet Tuesday).
 * Applied to package prices only; extras stay the same.
 */

export async function priceRules(supplierId: string): Promise<PriceRules> {
  const sql = await db();
  const rows = await sql<{ weekday: number | null; date: string | null; pct: number }[]>`select weekday, date::text as date, pct from price_rules where supplier_id = ${supplierId}`;
  const r: PriceRules = { weekday: {}, dates: {} };
  for (const x of rows) { if (x.weekday != null) r.weekday[x.weekday] = x.pct; else if (x.date) r.dates[x.date] = x.pct; }
  return r;
}

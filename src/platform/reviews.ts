import { db } from './db';
import { todayISO } from './util';

export type Review = { id: string; supplier_id: string; booking_id: string | null; author: string; rating: number; body: string; reply: string; replied_at: Date | null; hidden: boolean; created_at: Date };

export async function reviewsOf(supplierId: string, includeHidden = false) {
  const sql = await db();
  return sql<Review[]>`select * from reviews where supplier_id = ${supplierId} ${includeHidden ? sql`` : sql`and not hidden`} order by created_at desc`;
}
export async function ratingOf(supplierId: string) {
  const sql = await db();
  const [r] = await sql<{ avg: number | null; n: number }[]>`select round(avg(rating)::numeric, 1)::float as avg, count(*)::int as n from reviews where supplier_id = ${supplierId} and not hidden`;
  return r;
}
/** Couples can review a supplier once their booked wedding date has passed (genuine experiences only). */
export const canReview = (b: { status: string; date: string; source: string }) => (b.status === 'deposit' || b.status === 'paid') && b.source === 'asteria' && b.date <= todayISO();
export const stars = (n: number) => '★★★★★'.slice(0, Math.round(n)) + '☆☆☆☆☆'.slice(0, 5 - Math.round(n));

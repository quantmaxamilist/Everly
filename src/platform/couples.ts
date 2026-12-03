import { db } from './db';

/** Couples who've signed up, with their wedding details and what they're using — for Admin → Couples. */
export type CoupleRow = {
  id: string; name: string; email: string; status: string; created_at: Date; last_login: Date | null;
  date: string | null; town: string | null; region: string | null; guests: number | null; budget: number | null;
  guest_list: number; tracker: number; waiting: string | null;
};
export async function couplesList(q = '') {
  const sql = await db();
  return sql<CoupleRow[]>`
    select u.id, coalesce(nullif(w.names, ''), u.name) as name, u.email, u.status, u.created_at, u.last_login,
      w.date::text as date, w.place as town, w.region, w.guests, w.budget,
      (select count(*)::int from guests g where g.wedding_id = w.id) as guest_list,
      (select count(*)::int from own_suppliers o where o.wedding_id = w.id) as tracker,
      (select string_agg(ci.category, ', ' order by ci.category) from category_interest ci where ci.user_id = u.id) as waiting
    from users u left join weddings w on w.user_id = u.id
    where u.role = 'couple' and (${q} = '' or u.email ilike ${'%' + q + '%'} or u.name ilike ${'%' + q + '%'} or w.names ilike ${'%' + q + '%'} or w.place ilike ${'%' + q + '%'})
    order by u.created_at desc limit 2000`;
}

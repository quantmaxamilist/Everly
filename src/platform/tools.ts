import { db } from './db';
import { CATEGORIES } from './util';

/** Couple planning tools that work before suppliers are on Asteria: own-supplier tracker, budget split, day plan, custom tasks. */
export const TRACK_CATS = [...CATEGORIES, 'Rings', 'Other'] as const;
export const OWN_STATUS: Record<string, { label: string; tone: string }> = {
  researching: { label: 'Researching', tone: 'off' },
  enquired: { label: 'Enquired', tone: 'held' },
  booked: { label: 'Booked', tone: 'ok' },
  paid: { label: 'Paid in full', tone: 'done' },
};
export type OwnSupplier = { id: string; category: string; name: string; status: string; cost: number; paid: number; due: string | null; contact: string; notes: string };
export type OwnTask = { id: string; title: string; due: string | null; done: boolean };

export async function ownSuppliersOf(weddingId: string) {
  const sql = await db();
  return sql<OwnSupplier[]>`select id, category, name, status, cost, paid, due::text as due, contact, notes from own_suppliers where wedding_id = ${weddingId} order by created_at`;
}
export async function ownTasksOf(weddingId: string) {
  const sql = await db();
  return sql<OwnTask[]>`select id, title, due::text as due, done from own_tasks where wedding_id = ${weddingId} order by due nulls last, created_at`;
}
export const ownBooked = (o: OwnSupplier) => o.status === 'booked' || o.status === 'paid';

/** A typical UK starting split of the budget — a guide the couple changes to suit them. */
export const BUDGET_SPLIT: [string, number][] = [
  ['Venues', 30], ['Catering', 18], ['Photographers', 10], ['Bridalwear', 8], ['Music', 6], ['Florists', 6], ['Videographers', 5],
  ['Styling & decor', 4], ['Hair & make-up', 3], ['Cakes', 3], ['Rings', 2], ['Stationery', 2], ['Transport', 2], ['Other', 1],
];

/** How many approved suppliers each category has — empty ones show as "Coming soon". */
export async function categoryCounts(): Promise<Record<string, number>> {
  const sql = await db();
  const rows = await sql<{ category: string; n: number }[]>`select category, count(*)::int as n from suppliers where status = 'approved' and deleted_at is null group by category`;
  return Object.fromEntries(rows.map((r) => [r.category, r.n]));
}

export type DayRow = { time: string; what: string; who: string };
export const DAY_TEMPLATES: { key: string; name: string; blurb: string; rows: DayRow[] }[] = [
  { key: 'classic', name: 'Classic afternoon', blurb: 'Ceremony at 2pm, everything at one venue', rows: [
    { time: '09:00', what: 'Hair & make-up begins', who: 'Hair & make-up' }, { time: '12:00', what: 'Photographer arrives for getting-ready shots', who: 'Photographer' },
    { time: '13:30', what: 'Guests arrive', who: 'Ushers' }, { time: '14:00', what: 'Ceremony', who: 'Registrar / celebrant' },
    { time: '14:45', what: 'Drinks reception, canapés & photos', who: 'Venue · Photographer' }, { time: '16:30', what: 'Called to the wedding breakfast', who: 'Venue' },
    { time: '17:00', what: 'Wedding breakfast', who: 'Caterer' }, { time: '18:45', what: 'Speeches', who: '' },
    { time: '19:30', what: 'Evening guests arrive', who: '' }, { time: '20:00', what: 'Cake cutting & first dance', who: 'Band / DJ' },
    { time: '21:30', what: 'Evening food', who: 'Caterer' }, { time: '00:00', what: 'Carriages', who: 'Transport' },
  ] },
  { key: 'church', name: 'Church + reception', blurb: 'Morning church service, then travel to the venue', rows: [
    { time: '08:30', what: 'Hair & make-up begins', who: 'Hair & make-up' }, { time: '11:15', what: 'Cars arrive', who: 'Transport' },
    { time: '12:00', what: 'Church ceremony', who: 'Church' }, { time: '12:45', what: 'Confetti & group photos outside church', who: 'Photographer' },
    { time: '13:30', what: 'Travel to reception venue', who: 'Transport' }, { time: '14:00', what: 'Drinks reception', who: 'Venue' },
    { time: '15:30', what: 'Wedding breakfast', who: 'Caterer' }, { time: '17:30', what: 'Speeches', who: '' },
    { time: '19:00', what: 'Evening guests arrive', who: '' }, { time: '19:30', what: 'First dance', who: 'Band / DJ' },
    { time: '21:00', what: 'Evening food', who: 'Caterer' }, { time: '23:30', what: 'Carriages', who: 'Transport' },
  ] },
  { key: 'sunset', name: 'Late afternoon / sunset', blurb: 'Later ceremony with golden-hour photos', rows: [
    { time: '11:00', what: 'Hair & make-up begins', who: 'Hair & make-up' }, { time: '15:30', what: 'Guests arrive', who: '' },
    { time: '16:00', what: 'Ceremony', who: 'Celebrant' }, { time: '16:45', what: 'Drinks & lawn games', who: 'Venue' },
    { time: '18:00', what: 'Dinner', who: 'Caterer' }, { time: '19:30', what: 'Speeches', who: '' },
    { time: '20:00', what: 'Golden-hour portraits', who: 'Photographer' }, { time: '20:30', what: 'First dance & party', who: 'Band / DJ' },
    { time: '22:30', what: 'Late-night snacks', who: 'Caterer' }, { time: '00:30', what: 'Carriages', who: 'Transport' },
  ] },
  { key: 'small', name: 'Small & simple', blurb: 'Register office and a meal with close family', rows: [
    { time: '10:00', what: 'Get ready', who: '' }, { time: '12:00', what: 'Register office ceremony', who: 'Registrar' },
    { time: '12:30', what: 'Photos', who: 'Photographer' }, { time: '13:30', what: 'Lunch at the restaurant', who: 'Restaurant' },
    { time: '15:30', what: 'Speeches & cake', who: '' }, { time: '17:00', what: 'Drinks with friends', who: '' },
  ] },
];

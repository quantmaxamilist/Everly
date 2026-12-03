'use server';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { db } from '../db';
import { requireUser } from '../auth';
import { weddingFor } from '../data';
import { OWN_STATUS, TRACK_CATS, type DayRow } from '../tools';
import { CATEGORIES, clean, num } from '../util';

async function me() {
  const u = await requireUser('couple');
  let w = await weddingFor(u.id);
  if (!w) {
    const sql = await db();
    await sql`insert into weddings (user_id, names) values (${u.id}, ${u.name}) on conflict do nothing`;
    w = (await weddingFor(u.id))!;
  }
  return { u, w };
}
const go = (path: string, k: 'm' | 'e', msg: string) => { const [p, h] = path.split('#'); return redirect(p + (p.includes('?') ? '&' : '?') + new URLSearchParams({ [k]: msg }).toString() + (h ? '#' + h : '')); };
const iso = (v: string) => (/^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null);
const T = '/platform/couple/suppliers';

/* ---------- supplier tracker (any supplier, on Asteria or not) ---------- */
export async function saveOwnSupplier(fd: FormData) {
  const { w } = await me();
  const id = clean(fd.get('id'), 40);
  const category = clean(fd.get('category'), 60);
  const name = clean(fd.get('name'), 120);
  const anchor = `#c-${category.toLowerCase().replace(/[^a-z]+/g, '-')}`;
  if (!(TRACK_CATS as readonly string[]).includes(category)) go(T, 'e', 'Choose a category');
  if (!name) go(T + anchor, 'e', 'Add the supplier’s name');
  const status = OWN_STATUS[clean(fd.get('status'), 20)] ? clean(fd.get('status'), 20) : 'researching';
  const v = { name, status, cost: Math.max(0, num(fd.get('cost'))), paid: Math.max(0, num(fd.get('paid'))), due: iso(clean(fd.get('due'), 10)), contact: clean(fd.get('contact'), 200), notes: clean(fd.get('notes'), 2000) };
  const sql = await db();
  if (id) await sql`update own_suppliers set name = ${v.name}, status = ${v.status}, cost = ${v.cost}, paid = ${v.paid}, due = ${v.due}, contact = ${v.contact}, notes = ${v.notes} where id = ${id} and wedding_id = ${w.id}`;
  else await sql`insert into own_suppliers (wedding_id, category, name, status, cost, paid, due, contact, notes) values (${w.id}, ${category}, ${v.name}, ${v.status}, ${v.cost}, ${v.paid}, ${v.due}, ${v.contact}, ${v.notes})`;
  revalidatePath('/platform/couple', 'layout');
  go(T + anchor, 'm', id ? `${name} updated` : `${name} added to your ${category.toLowerCase()}`);
}
export async function deleteOwnSupplier(fd: FormData) {
  const { w } = await me();
  const sql = await db();
  await sql`delete from own_suppliers where id = ${clean(fd.get('id'), 40)} and wedding_id = ${w.id}`;
  revalidatePath('/platform/couple', 'layout');
  go(T, 'm', 'Removed');
}

/* ---------- budget planner ---------- */
export async function saveBudgetPlan(fd: FormData) {
  const { w } = await me();
  const amt = (v: unknown) => Math.max(0, Math.min(10_000_000, Math.round(Number(v) || 0)));
  let lines: { name: string; planned: number; spent: number }[] = [];
  try {
    const raw = JSON.parse(String(fd.get('lines') ?? '[]').slice(0, 20000)) as Record<string, unknown>[];
    lines = raw.slice(0, 60).map((l) => ({ name: String(l.name ?? '').trim().slice(0, 60), planned: amt(l.planned), spent: amt(l.spent) }))
      .filter((l) => l.name || l.planned || l.spent).map((l) => ({ ...l, name: l.name || 'Other' }));
  } catch { /* keep empty */ }
  const budget = Math.max(0, Math.min(10_000_000, num(fd.get('budget'))));
  const guests = Math.max(0, Math.min(1000, num(fd.get('guests'))));
  const sql = await db();
  await sql`update weddings set budget = ${budget}, guests = ${guests || w.guests}, budget_lines = ${sql.json(lines)} where id = ${w.id}`;
  revalidatePath('/platform/couple', 'layout');
  go('/platform/couple/budget#planner', 'm', 'Budget plan saved');
}

/* ---------- your own checklist tasks ---------- */
export async function addOwnTask(fd: FormData) {
  const { w } = await me();
  const title = clean(fd.get('title'), 200);
  if (!title) go('/platform/couple/checklist', 'e', 'Write what needs doing');
  const sql = await db();
  await sql`insert into own_tasks (wedding_id, title, due) values (${w.id}, ${title}, ${iso(clean(fd.get('due'), 10))})`;
  revalidatePath('/platform/couple/checklist');
  go('/platform/couple/checklist', 'm', 'Added to your checklist');
}
export async function toggleOwnTask(fd: FormData) {
  const { w } = await me();
  const sql = await db();
  const id = clean(fd.get('id'), 40);
  if (fd.get('remove')) await sql`delete from own_tasks where id = ${id} and wedding_id = ${w.id}`;
  else await sql`update own_tasks set done = not done where id = ${id} and wedding_id = ${w.id}`;
  revalidatePath('/platform/couple/checklist');
  redirect('/platform/couple/checklist' + (fd.get('v') ? `?v=${clean(fd.get('v'), 10)}` : ''));
}

/* ---------- wedding-day timeline ---------- */
export async function saveDayPlan(fd: FormData) {
  const { w } = await me();
  let rows: DayRow[] = [];
  try {
    const raw = JSON.parse(clean(fd.get('rows'), 20000) || '[]') as Partial<DayRow>[];
    rows = raw.slice(0, 60).map((r) => ({ time: String(r.time ?? '').slice(0, 5), what: String(r.what ?? '').slice(0, 160), who: String(r.who ?? '').slice(0, 80) }))
      .filter((r) => r.what.trim() || r.time);
  } catch { /* keep empty */ }
  const sql = await db();
  await sql`update weddings set day_plan = ${sql.json(rows)} where id = ${w.id}`;
  revalidatePath('/platform/couple/day');
  go('/platform/couple/day', 'm', 'Timeline saved');
}

/* ---------- guests: paste a list, guest-number planner ---------- */
export async function importGuests(fd: FormData) {
  const { w } = await me();
  const lines = clean(fd.get('list'), 50000).split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const rows = lines.filter((l, i) => !(i === 0 && /^name\s*,/i.test(l))).slice(0, 500).map((l) => {
    const c = l.split(/[,\t]/).map((x) => x.trim().replace(/^"|"$/g, ''));
    return { name: c[0]?.slice(0, 120) ?? '', side: (c[1] ?? '').slice(0, 40), plus: Math.min(5, Math.max(0, num(c[2] ?? '0'))), email: (c[3] ?? '').slice(0, 200), dietary: (c[4] ?? '').slice(0, 200) };
  }).filter((r) => r.name);
  if (!rows.length) go('/platform/couple/guests#quick', 'e', 'Paste one guest per line');
  const sql = await db();
  for (const r of rows) await sql`insert into guests (wedding_id, name, side, plus_ones, email, dietary) values (${w.id}, ${r.name}, ${r.side}, ${r.plus}, ${r.email}, ${r.dietary})`;
  revalidatePath('/platform/couple', 'layout');
  go('/platform/couple/guests', 'm', `${rows.length} guest${rows.length === 1 ? '' : 's'} added`);
}
export async function setGuestNumber(fd: FormData) {
  const { w } = await me();
  const n = Math.max(0, Math.min(1000, num(fd.get('guests'))));
  const sql = await db();
  await sql`update weddings set guests = ${n} where id = ${w.id}`;
  revalidatePath('/platform/couple', 'layout');
  go('/platform/couple/guests#planner', 'm', `Planning for ${n} guests — supplier prices update to match`);
}

/* ---------- explore: tell me when a category arrives ---------- */
export async function toggleInterest(fd: FormData) {
  const { u, w } = await me();
  const cat = clean(fd.get('cat'), 60);
  if (!(CATEGORIES as readonly string[]).includes(cat)) go('/platform/couple/explore', 'e', 'Unknown category');
  const sql = await db();
  const [had] = await sql`delete from category_interest where user_id = ${u.id} and category = ${cat} returning 1`;
  if (!had) await sql`insert into category_interest (user_id, category, region) values (${u.id}, ${cat}, ${w.region}) on conflict do nothing`;
  revalidatePath('/platform/couple/explore');
  go('/platform/couple/explore?cat=' + encodeURIComponent(cat), 'm', had ? 'Okay — we won’t email you about this' : `We’ll let you know as soon as ${cat.toLowerCase()} join Asteria`);
}

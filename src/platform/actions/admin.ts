'use server';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { randomBytes } from 'node:crypto';
import { db, setSetting } from '../db';
import { hashPassword, requireUser, setGatePassword, unlockGate } from '../auth';
import { notify } from '../data';
import { deleteFile } from '../storage';
import { PLANS, clean, qs } from '../util';

const go = (path: string, k: 'm' | 'e', msg: string) => redirect(path + qs({ [k]: msg }));
const back = (fd: FormData, fallback: string) => { const b = clean(fd.get('back'), 200); return b.startsWith('/admin') ? b.split('?')[0] : fallback; };

export async function setSupplierStatus(fd: FormData) {
  await requireUser('admin');
  const id = clean(fd.get('id'), 40); const status = clean(fd.get('status'), 20);
  if (!['approved', 'pending', 'suspended'].includes(status)) go('/admin/suppliers', 'e', 'Unknown status');
  const sql = await db();
  const [s] = await sql<{ name: string; user_id: string }[]>`update suppliers set status = ${status}, approved_at = case when ${status} = 'approved' then coalesce(approved_at, now()) else approved_at end where id = ${id} returning name, user_id`;
  if (s && status === 'approved') await notify(s.user_id, 'Your listing is approved and now live on Asteria', '/platform/supplier/listing');
  if (s && status === 'suspended') await notify(s.user_id, 'Your listing has been hidden from couples — contact hello@asteria-events.com', '/platform/supplier');
  revalidatePath('/admin');
  go(back(fd, '/admin/suppliers'), 'm', `${s?.name ?? 'Supplier'} ${status === 'approved' ? 'approved — now live' : status === 'suspended' ? 'hidden' : 'set to pending'}`);
}

/**
 * Permanently deletes a supplier: their login, listing, photos, packages and enquiries.
 * Blocked while they have a signed or paid booking, or a paid plan/Featured/Spotlight still running,
 * so a couple never loses a confirmed booking and nobody keeps getting charged.
 */
export async function deleteSupplier(fd: FormData) {
  await requireUser('admin');
  const id = clean(fd.get('id'), 40);
  const to = back(fd, '/admin/suppliers');
  const sql = await db();
  const [s] = await sql<{ name: string; user_id: string; brochure_url: string | null; plan_sub: string | null; featured_sub: string | null; spotlight_sub: string | null }[]>`
    select name, user_id, brochure_url, plan_sub, featured_sub, spotlight_sub from suppliers where id = ${id}`;
  if (!s) return go(to, 'e', 'That supplier has already been deleted');
  const [{ n }] = await sql<{ n: number }[]>`select count(*)::int as n from bookings where supplier_id = ${id} and status in ('contract','deposit','paid')`;
  if (n) return go(to, 'e', `${s.name} has ${n} active booking${n === 1 ? '' : 's'} (contract sent, deposit or paid) — use Hide instead so those couples keep their booking`);
  if (s.plan_sub || s.featured_sub || s.spotlight_sub) return go(to, 'e', `${s.name} is paying for a plan, Featured or Spotlight — cancel that in Stripe first, or use Hide`);
  const open = await sql<{ couple_user_id: string | null }[]>`select distinct couple_user_id from bookings where supplier_id = ${id} and status = 'enquiry'`;
  const files = await sql<{ url: string }[]>`select url from photos where supplier_id = ${id}`;
  await sql`delete from users where id = ${s.user_id}`; // cascades to the listing, photos, packages, enquiries, messages
  for (const o of open) await notify(o.couple_user_id, `${s.name} is no longer on Asteria, so your enquiry with them has been closed`, '/platform/couple');
  await Promise.all([...files.map((f) => deleteFile(f.url)), deleteFile(s.brochure_url)]);
  revalidatePath('/admin');
  go(to, 'm', `${s.name} has been deleted`);
}

export async function setSupplierFlags(fd: FormData) {
  await requireUser('admin');
  const id = clean(fd.get('id'), 40);
  const plan = clean(fd.get('plan'), 20);
  const sql = await db();
  await sql`update suppliers set featured = ${fd.get('featured') === 'on'}, spotlight = ${fd.get('spotlight') === 'on'},
    plan = ${PLANS.some((p) => p.id === plan) ? plan : 'founding'} where id = ${id}`;
  revalidatePath('/admin/suppliers');
  go(back(fd, '/admin/suppliers'), 'm', 'Supplier updated');
}

export async function setUserStatus(fd: FormData) {
  const me = await requireUser('admin');
  const id = clean(fd.get('id'), 40); const status = fd.get('status') === 'suspended' ? 'suspended' : 'active';
  if (id === me.id) go('/admin/users', 'e', 'You can’t suspend your own account');
  const sql = await db();
  await sql`update users set status = ${status} where id = ${id}`;
  revalidatePath('/admin/users');
  go('/admin/users', 'm', status === 'suspended' ? 'Account suspended' : 'Account re-activated');
}

export async function resetUserPassword(fd: FormData) {
  await requireUser('admin');
  const id = clean(fd.get('id'), 40);
  const temp = randomBytes(6).toString('base64url');
  const sql = await db();
  const [u] = await sql<{ email: string }[]>`update users set password_hash = ${await hashPassword(temp)} where id = ${id} returning email`;
  revalidatePath('/admin/users');
  go('/admin/users', 'm', `Temporary password for ${u?.email}: ${temp} — send it to them; they can change it in their account.`);
}

export async function addAdmin(fd: FormData) {
  await requireUser('admin');
  const email = clean(fd.get('email'), 200).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) go('/admin/settings', 'e', 'Enter a valid email');
  const temp = randomBytes(6).toString('base64url');
  const sql = await db();
  const [ex] = await sql`select 1 from users where email = ${email}`;
  if (ex) go('/admin/settings', 'e', 'That email already has an account');
  await sql`insert into users (email, password_hash, name, role) values (${email}, ${await hashPassword(temp)}, ${clean(fd.get('name'), 120)}, 'admin')`;
  go('/admin/settings', 'm', `Admin added. Temporary password for ${email}: ${temp}`);
}

export async function changeGate(fd: FormData) {
  await requireUser('admin');
  const pw = clean(fd.get('gate'), 200);
  if (pw.length < 6) go('/admin/settings', 'e', 'Use at least 6 characters');
  await setGatePassword(pw);
  await unlockGate(pw);
  go('/admin/settings', 'm', 'Platform password changed — everyone else will need the new one');
}

/** Make the platform public (no platform password) or put the password back on. */
export async function setPublic(fd: FormData) {
  await requireUser('admin');
  const open = fd.get('open') === '1';
  await setSetting('gate_open', open ? '1' : '0');
  go('/admin/settings', 'm', open ? 'The platform is now public — anyone can sign up without a password' : 'The platform password is back on — people need it to get in');
}

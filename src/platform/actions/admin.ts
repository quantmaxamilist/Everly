'use server';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { randomBytes } from 'node:crypto';
import { db, setSetting } from '../db';
import { hashPassword, requireUser, setGatePassword, unlockGate } from '../auth';
import { notify } from '../data';
import { deleteFile } from '../storage';
import { PLANS, clean, qs } from '../util';

const go = (path: string, k: 'm' | 'e', msg: string) => redirect(path + (path.includes('?') ? '&' + qs({ [k]: msg }).slice(1) : qs({ [k]: msg })));
const back = (fd: FormData, fallback: string) => { const b = clean(fd.get('back'), 200); return b.startsWith('/admin') ? b.split('?')[0] : fallback; };

export async function setSupplierStatus(fd: FormData) {
  await requireUser('admin');
  const id = clean(fd.get('id'), 40); const status = clean(fd.get('status'), 20);
  if (!['approved', 'pending', 'suspended'].includes(status)) go('/admin/suppliers', 'e', 'Unknown status');
  const sql = await db();
  const [s] = await sql<{ name: string; user_id: string }[]>`update suppliers set status = ${status}, approved_at = case when ${status} = 'approved' then coalesce(approved_at, now()) else approved_at end where id = ${id} returning name, user_id`;
  if (s && status === 'approved') {
    await notify(s.user_id, 'Your listing is approved and now live on Asteria', '/platform/supplier/listing');
    // couples who asked to hear when this kind of supplier arrives (in their region, or anywhere if they travel)
    const fans = await sql<{ user_id: string; category: string }[]>`update category_interest ci set notified_at = now()
      from suppliers sp where sp.id = ${id} and ci.category = sp.category and ci.notified_at is null and (ci.region = '' or ci.region = sp.region or sp.travels)
      returning ci.user_id, ci.category`;
    for (const f of fans) await notify(f.user_id, `${f.category} are now on Asteria — ${s.name} just joined`, `/platform/couple/explore?cat=${encodeURIComponent(f.category)}`);
  }
  if (s && status === 'suspended') await notify(s.user_id, 'Your listing has been hidden from couples — contact hello@asteria-events.com', '/platform/supplier');
  revalidatePath('/admin');
  go(back(fd, '/admin/suppliers'), 'm', `${s?.name ?? 'Supplier'} ${status === 'approved' ? 'approved — now live' : status === 'suspended' ? 'hidden' : 'set to pending'}`);
}

type Doomed = { name: string; user_id: string; brochure_url: string | null; plan_sub: string | null; featured_sub: string | null; spotlight_sub: string | null; deleted_at: Date | null };
async function deleteBlock(id: string, s: Doomed) {
  const sql = await db();
  const [{ n }] = await sql<{ n: number }[]>`select count(*)::int as n from bookings where supplier_id = ${id} and status in ('contract','deposit','paid')`;
  if (n) return `${s.name} has ${n} active booking${n === 1 ? '' : 's'} (contract sent, deposit or paid) — use Hide instead so those couples keep their booking`;
  if (s.plan_sub || s.featured_sub || s.spotlight_sub) return `${s.name} is paying for a plan, Featured or Spotlight — cancel that in Stripe first, or use Hide`;
  return '';
}
async function doomed(id: string) {
  const sql = await db();
  const [s] = await sql<Doomed[]>`select name, user_id, brochure_url, plan_sub, featured_sub, spotlight_sub, deleted_at from suppliers where id = ${id}`;
  return s;
}

/**
 * Deletes a supplier into the bin (Admin → Suppliers → Deleted), where it can be restored.
 * Their listing disappears, they can't log in, and open enquiries are closed (and reopened on restore).
 * Blocked while they have a signed or paid booking, or a paid plan/Featured/Spotlight still running.
 */
export async function deleteSupplier(fd: FormData) {
  const me = await requireUser('admin');
  const id = clean(fd.get('id'), 40);
  const to = back(fd, '/admin/suppliers');
  const s = await doomed(id);
  if (!s || s.deleted_at) return go(to, 'e', 'That supplier has already been deleted');
  const why = await deleteBlock(id, s);
  if (why) return go(to, 'e', why);
  const sql = await db();
  const open = await sql<{ id: string; couple_user_id: string | null }[]>`select id, couple_user_id from bookings where supplier_id = ${id} and status = 'enquiry'`;
  await sql.begin(async (tx) => {
    await tx`update bookings set status = 'declined', updated_at = now() where id = any(${open.map((o) => o.id)})`;
    await tx`update suppliers set status_before = status, status = 'suspended', deleted_at = now(), deleted_by = ${me.name || me.email},
      closed_enquiries = ${open.map((o) => o.id)} where id = ${id}`;
    await tx`update users set status = 'suspended' where id = ${s.user_id}`;
  });
  for (const c of new Set(open.map((o) => o.couple_user_id))) await notify(c, `${s.name} is no longer on Asteria, so your enquiry with them has been closed`, '/platform/couple');
  revalidatePath('/admin');
  go(to, 'm', `${s.name} deleted — you can restore them from the Deleted tab`);
}

/** Brings a deleted supplier back exactly as they were (listing status, login, and the enquiries that were closed). */
export async function restoreSupplier(fd: FormData) {
  await requireUser('admin');
  const id = clean(fd.get('id'), 40);
  const sql = await db();
  const [s] = await sql<{ name: string; user_id: string; status_before: string | null; closed_enquiries: string[] }[]>`
    select name, user_id, status_before, closed_enquiries from suppliers where id = ${id} and deleted_at is not null`;
  if (!s) return go('/admin/suppliers?f=deleted', 'e', 'That supplier isn’t in the deleted list any more');
  const status = ['approved', 'pending', 'suspended'].includes(s.status_before ?? '') ? s.status_before! : 'pending';
  const reopened = await sql.begin(async (tx) => {
    const r = await tx<{ couple_user_id: string | null }[]>`update bookings set status = 'enquiry', updated_at = now()
      where id = any(${s.closed_enquiries}) and status = 'declined' returning couple_user_id`;
    await tx`update suppliers set status = ${status}, deleted_at = null, deleted_by = null, status_before = null, closed_enquiries = '{}' where id = ${id}`;
    await tx`update users set status = 'active' where id = ${s.user_id}`;
    return r;
  });
  for (const c of new Set(reopened.map((o) => o.couple_user_id))) await notify(c, `${s.name} is back on Asteria — your enquiry with them is open again`, '/platform/couple');
  revalidatePath('/admin');
  go('/admin/suppliers', 'm', `${s.name} restored${status === 'approved' ? ' — live again' : status === 'pending' ? ' — waiting for approval' : ' — still hidden'}`);
}

/** Permanently removes a supplier from the bin: login, listing, photos, packages, enquiries and messages. Can't be undone. */
export async function purgeSupplier(fd: FormData) {
  await requireUser('admin');
  const id = clean(fd.get('id'), 40);
  const to = '/admin/suppliers?f=deleted';
  const s = await doomed(id);
  if (!s || !s.deleted_at) return go(to, 'e', 'Only suppliers in the Deleted tab can be removed for good');
  const why = await deleteBlock(id, s);
  if (why) return go(to, 'e', why);
  const sql = await db();
  const files = await sql<{ url: string }[]>`select url from photos where supplier_id = ${id}`;
  await sql`delete from users where id = ${s.user_id}`; // cascades to the listing, photos, packages, enquiries, messages
  await Promise.all([...files.map((f) => deleteFile(f.url)), deleteFile(s.brochure_url)]);
  revalidatePath('/admin');
  go(to, 'm', `${s.name} removed for good`);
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
export async function setMarket(fd: FormData) {
  await requireUser('admin');
  const open = fd.get('open') === '1';
  await setSetting('couple_market', open ? '1' : '0');
  revalidatePath('/platform/couple', 'layout');
  go('/admin/settings', 'm', open ? 'Couples can now find, save, compare and book suppliers' : 'Supplier search is hidden from couples again — they see “Coming soon”');
}

export async function setPublic(fd: FormData) {
  await requireUser('admin');
  const open = fd.get('open') === '1';
  await setSetting('gate_open', open ? '1' : '0');
  go('/admin/settings', 'm', open ? 'The platform is now public — anyone can sign up without a password' : 'The platform password is back on — people need it to get in');
}

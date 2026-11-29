'use server';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { db } from '../db';
import { requireUser } from '../auth';
import { bookingById, notify, supplierById, supplierFor } from '../data';
import { canReview } from '../reviews';
import { clean, qs } from '../util';

/* couples: review a supplier after the wedding */
export async function leaveReview(fd: FormData) {
  const u = await requireUser('couple');
  const b = await bookingById(clean(fd.get('id'), 40));
  if (!b || b.couple_user_id !== u.id) redirect('/platform/couple');
  const back = `/platform/couple/bookings/${b.id}`;
  if (!canReview(b)) redirect(back + qs({ e: 'You can review once your wedding date has passed' }));
  const rating = Math.round(Number(fd.get('rating')));
  const body = clean(fd.get('body'), 2000);
  if (!(rating >= 1 && rating <= 5)) redirect(back + qs({ e: 'Choose a star rating' }));
  if (body.length < 10) redirect(back + qs({ e: 'Write a few words about your experience' }));
  const sql = await db();
  const sup = (await supplierById(b.supplier_id))!;
  await sql`insert into reviews (supplier_id, booking_id, user_id, author, rating, body) values (${b.supplier_id}, ${b.id}, ${u.id}, ${b.couple_name}, ${rating}, ${body})
    on conflict (booking_id) do update set rating = excluded.rating, body = excluded.body, created_at = now()`;
  await notify(sup.user_id, `${b.couple_name} left you a ${rating}★ review`, '/platform/supplier/listing#reviews');
  revalidatePath(`/platform/couple/s/${b.supplier_id}`);
  redirect(back + qs({ m: 'Thanks for your review!' }));
}

/* suppliers: public reply */
export async function replyReview(fd: FormData) {
  const u = await requireUser('supplier');
  const sup = await supplierFor(u.id);
  const sql = await db();
  const reply = clean(fd.get('reply'), 1500);
  await sql`update reviews set reply = ${reply}, replied_at = ${reply ? new Date() : null} where id = ${clean(fd.get('id'), 40)} and supplier_id = ${sup!.id}`;
  revalidatePath('/platform/supplier/listing');
  redirect('/platform/supplier/listing' + qs({ m: reply ? 'Reply posted' : 'Reply removed' }) + '#reviews');
}

/* admin: hide or show a review (moderation) */
export async function setReviewHidden(fd: FormData) {
  await requireUser('admin');
  const sql = await db();
  const hide = fd.get('hide') === '1';
  const [r] = await sql<{ supplier_id: string }[]>`update reviews set hidden = ${hide} where id = ${clean(fd.get('id'), 40)} returning supplier_id`;
  const back = clean(fd.get('back'), 200) || (r ? `/platform/couple/s/${r.supplier_id}` : '/admin');
  redirect(back + qs({ m: hide ? 'Review hidden' : 'Review shown again' }));
}

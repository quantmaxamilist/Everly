'use server';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { db } from '../db';
import { requireUser } from '../auth';
import { notify, supplierFor } from '../data';
import { STEPS, isStep, setupOf } from '../setup';
import { CATEGORIES, REGIONS, STYLES, clean, num, qs } from '../util';

const S = '/platform/supplier/setup';

async function me() {
  const u = await requireUser('supplier');
  const sup = await supplierFor(u.id);
  if (!sup) redirect('/platform/login');
  return { u, sup };
}

/** Saves one set-up step (only the fields that step shows), then moves on, stays, or leaves to finish later. */
export async function saveSetup(fd: FormData) {
  const { sup } = await me();
  const step = clean(fd.get('step'), 20);
  if (!isStep(step)) redirect(S);
  const sql = await db();
  if (step === 'business') {
    const category = clean(fd.get('category'), 60);
    const region = clean(fd.get('region'), 60);
    const name = clean(fd.get('name'), 120);
    await sql`update suppliers set
      name = ${name || sup.name},
      category = ${(CATEGORIES as readonly string[]).includes(category) ? category : sup.category},
      region = ${REGIONS.includes(region) ? region : sup.region},
      town = ${clean(fd.get('town'), 80)}
      where id = ${sup.id}`;
  } else if (step === 'about' && !fd.get('full')) {
    // the quick description box on the last page — only the description
    await sql`update suppliers set about = ${clean(fd.get('about'), 4000)} where id = ${sup.id}`;
    revalidatePath('/platform/supplier', 'layout');
    redirect(`${S}/review` + qs({ m: 'Description saved' }));
  } else if (step === 'about') {
    const style = clean(fd.get('style'), 60);
    await sql`update suppliers set about = ${clean(fd.get('about'), 4000)}, style = ${STYLES.includes(style) ? style : ''},
      capacity = ${num(fd.get('capacity')) || null}, travels = ${fd.get('travels') === 'on'} where id = ${sup.id}`;
  } else if (step === 'contact') {
    await sql`update suppliers set phone = ${clean(fd.get('phone'), 40)}, website = ${clean(fd.get('website'), 200)} where id = ${sup.id}`;
  }
  revalidatePath('/platform/supplier', 'layout');
  const go = clean(fd.get('go'), 10);
  if (go === 'later') {
    const st = await setupOf((await supplierFor(sup.user_id))!);
    redirect('/platform/supplier' + qs({ m: `Saved — your listing is ${st.pct}% ready. Pick up where you left off any time.` }));
  }
  const i = STEPS.findIndex((x) => x.key === step);
  redirect(`${S}/${STEPS[Math.min(i + 1, STEPS.length - 1)].key}`);
}

/** Last step: sends the listing to Asteria to approve, then starts the tutorial. */
export async function submitSetup() {
  const { sup } = await me();
  const st = await setupOf(sup);
  if (st.missing.length) redirect(`${S}/review` + qs({ e: `Almost there — please ${st.missing[0]}.` }));
  const sql = await db();
  const [r] = await sql<{ first: boolean }[]>`update suppliers set setup_submitted_at = coalesce(setup_submitted_at, now()) where id = ${sup.id}
    returning (setup_submitted_at > now() - interval '5 seconds') as first`;
  if (r?.first && sup.status === 'pending') {
    const admins = await sql<{ id: string }[]>`select id from users where role = 'admin'`;
    for (const a of admins) await notify(a.id, `${sup.name} (${sup.category}) has finished their listing — ready to approve`, '/admin/suppliers?f=pending');
  }
  revalidatePath('/platform/supplier', 'layout');
  redirect('/platform/supplier/tour?first=1');
}

export async function finishTour() {
  const { sup } = await me();
  const sql = await db();
  await sql`update suppliers set tour_done_at = now() where id = ${sup.id}`;
  revalidatePath('/platform/supplier');
  redirect('/platform/supplier' + qs({ m: sup.status === 'approved' ? 'You’re all set — your listing is live.' : 'You’re all set. We’ll let you know as soon as your listing is approved.' }));
}

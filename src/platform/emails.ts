import { db } from './db';
import { notify } from './data';
import { escapeHtml, sendMail, wrap } from './mail';
import { addDaysISO, balanceDue, depositOf, fmtDate, gbp, todayISO } from './util';

/**
 * Automated emails (sent through Resend once RESEND_API_KEY is set; skipped quietly before that).
 * Reminders are only ever sent once each (email_log), and message alerts at most every 15 minutes per conversation.
 */
const SITE = 'https://www.asteria-events.com';
const long = { day: 'numeric', month: 'long', year: 'numeric' } as const;

async function emailOf(userId: string | null | undefined) {
  if (!userId) return null;
  const sql = await db();
  const [u] = await sql<{ email: string; name: string; status: string }[]>`select email, name, status from users where id = ${userId}`;
  return u && u.status === 'active' ? u : null;
}
/** Records a send; returns false if this key was already sent (or sent within `minutes`). */
async function once(key: string, minutes?: number) {
  const sql = await db();
  if (minutes) {
    const r = await sql`insert into email_log (key) values (${key}) on conflict (key) do update set at = now()
      where email_log.at < now() - make_interval(mins => ${minutes}) returning key`;
    return r.length > 0;
  }
  const r = await sql`insert into email_log (key) values (${key}) on conflict do nothing returning key`;
  return r.length > 0;
}
async function toUser(userId: string | null | undefined, subject: string, title: string, body: string, cta?: { href: string; label: string }) {
  const u = await emailOf(userId);
  if (u) await sendMail(u.email, subject, wrap(title, body, cta && { href: SITE + cta.href, label: cta.label }));
}

/* ---------------- account ---------------- */
export async function welcomeEmail(userId: string, role: 'couple' | 'supplier', name: string) {
  if (role === 'supplier') {
    await toUser(userId, 'Welcome to Asteria', `Welcome, ${name}`,
      `<p>Your supplier account is ready. Next:</p><ol><li>Add at least 3 photos</li><li>Add a package with your prices</li><li>Write a few lines about your business</li></ol>
       <p>We'll check your listing and let you know as soon as you're live. Our step-by-step guide is at <a href="${SITE}/suppliers/join">asteria-events.com/suppliers/join</a>.</p>`,
      { href: '/platform/supplier/listing', label: 'Set up your listing' });
  } else {
    await toUser(userId, 'Welcome to Asteria', `Welcome, ${name}`,
      `<p>Congratulations on your engagement! Add your date, guest numbers and budget, then explore suppliers, build your plan and send booking requests — all in one place.</p>`,
      { href: '/platform/couple/settings', label: 'Start planning' });
  }
}

/* ---------------- bookings ---------------- */
type B = { id: string; couple_name: string; couple_user_id: string | null; couple_email: string; date: string; total: number; deposit_pct: number; paid: number; balance_weeks: number; package_name: string };
type S = { name: string; user_id: string };
const coupleLink = (b: B) => `/platform/couple/bookings/${b.id}`;
const supLink = (b: B) => `/platform/supplier/enquiries/${b.id}`;

export async function messageAlert(b: B, sup: S, fromSide: 'couple' | 'supplier', body: string) {
  const to = fromSide === 'couple' ? sup.user_id : b.couple_user_id;
  if (!to || !(await once(`msg:${b.id}:${to}`, 15))) return;
  const from = fromSide === 'couple' ? b.couple_name : sup.name;
  await toUser(to, `New message from ${from}`, `New message from ${from}`,
    `<p style="border-left:3px solid #ddd6c8;padding-left:12px;white-space:pre-line">${escapeHtml(body.slice(0, 600))}${body.length > 600 ? '…' : ''}</p>`,
    { href: fromSide === 'couple' ? supLink(b) : coupleLink(b), label: 'Reply on Asteria' });
}
export async function contractSentEmail(b: B, sup: S) {
  await toUser(b.couple_user_id, `${sup.name} sent you their contract`, 'Your contract is ready',
    `<p>${escapeHtml(sup.name)} has sent their contract for <b>${fmtDate(b.date, long)}</b>: ${escapeHtml(b.package_name)}, ${gbp(b.total)} in total, with a ${b.deposit_pct}% deposit (${gbp(depositOf(b))}).</p>
     <p>Your date is booked once you sign and pay the deposit — until then it's still open to other couples.</p>`, { href: coupleLink(b), label: 'Review and sign' });
}
export async function contractSignedEmail(b: B, sup: S, signedBy: string) {
  await toUser(sup.user_id, `${b.couple_name} signed your contract`, 'Contract signed',
    `<p>${escapeHtml(signedBy)} signed your contract for <b>${fmtDate(b.date, long)}</b>. The deposit of ${gbp(depositOf(b))} is now due.</p>`, { href: supLink(b), label: 'Open booking' });
}
export async function declinedEmail(b: B, sup: S, reason: string) {
  await toUser(b.couple_user_id, `${sup.name} can't take your booking`, 'Booking request declined',
    `<p>Sorry — ${escapeHtml(sup.name)} can't take your booking for ${fmtDate(b.date, long)}.${reason ? ` They said: “${escapeHtml(reason)}”` : ''}</p><p>There are more suppliers to explore on Asteria.</p>`,
    { href: '/platform/couple/explore', label: 'Explore suppliers' });
}
export async function cancelledEmail(b: B, sup: S, by: 'couple' | 'supplier' | 'admin', reason: string) {
  const body = `<p>The booking for <b>${fmtDate(b.date, long)}</b> (${escapeHtml(b.package_name)}) has been cancelled${reason ? `: “${escapeHtml(reason)}”` : '.'}</p><p>Any refund follows the cancellation terms in the contract.</p>`;
  if (by !== 'supplier') await toUser(sup.user_id, `Booking cancelled — ${b.couple_name}`, 'Booking cancelled', body, { href: supLink(b), label: 'Open booking' });
  if (by !== 'couple') await toUser(b.couple_user_id, `Booking cancelled — ${sup.name}`, 'Booking cancelled', body, { href: coupleLink(b), label: 'Open booking' });
}

/* ---------------- daily reminders ---------------- */
/** Runs once a day (Vercel Cron → /api/cron/reminders). Safe to run more often: every reminder is sent once. */
export async function runReminders() {
  const sql = await db();
  const today = todayISO();
  let sent = 0;
  const rows = await sql<(B & { status: string; source: string; contract_signed_at: Date | null; contract_sent_at: Date | null; supplier_name: string; supplier_user: string })[]>`
    select b.id, b.couple_name, b.couple_user_id, b.couple_email, b.date::text as date, b.total, b.deposit_pct, b.paid, b.balance_weeks, b.package_name, b.status, b.source,
      b.contract_signed_at, b.contract_sent_at, s.name as supplier_name, s.user_id as supplier_user
    from bookings b join suppliers s on s.id = b.supplier_id
    where b.status in ('contract','deposit','paid') and b.date >= ${today}::date`;
  for (const b of rows) {
    const sup = { name: b.supplier_name, user_id: b.supplier_user };
    const daysSince = (d: Date | null) => (d ? Math.floor((Date.now() - new Date(d).getTime()) / 86400000) : 0);
    // contract sent but not signed: nudge the couple after 3 and 7 days
    if (b.status === 'contract' && !b.contract_signed_at && b.couple_user_id) {
      for (const n of [3, 7]) if (daysSince(b.contract_sent_at) >= n && (await once(`sign-${n}:${b.id}`))) {
        await notify(b.couple_user_id, `Reminder: ${sup.name}'s contract is waiting for your signature`, coupleLink(b));
        await toUser(b.couple_user_id, `Reminder: sign ${sup.name}'s contract`, 'Your contract is waiting',
          `<p>${escapeHtml(sup.name)}'s contract for ${fmtDate(b.date, long)} hasn't been signed yet. Your date isn't held until you sign and pay the deposit.</p>`, { href: coupleLink(b), label: 'Review and sign' });
        sent++;
      }
    }
    // signed but deposit not paid: remind after 2 and 7 days
    const depositLeft = depositOf(b) - b.paid;
    if (b.status === 'contract' && b.contract_signed_at && depositLeft > 0 && b.couple_user_id) {
      for (const n of [2, 7]) if (daysSince(b.contract_signed_at) >= n && (await once(`dep-${n}:${b.id}`))) {
        await notify(b.couple_user_id, `Reminder: ${gbp(depositLeft)} deposit due to ${sup.name}`, coupleLink(b));
        await toUser(b.couple_user_id, `Reminder: deposit due to ${sup.name}`, 'Your deposit is due',
          `<p>Your deposit of <b>${gbp(depositLeft)}</b> to ${escapeHtml(sup.name)} is due. Paying it books your date of ${fmtDate(b.date, long)}.</p>`, { href: coupleLink(b), label: 'Pay deposit' });
        await notify(sup.user_id, `${b.couple_name}'s ${gbp(depositLeft)} deposit is still outstanding`, supLink(b));
        sent++;
      }
    }
    // balance: remind 14 days and 3 days before it's due, and on the day
    const left = b.total - b.paid;
    if (b.status === 'deposit' && left > 0) {
      const due = balanceDue(b);
      for (const n of [14, 3, 0]) if (addDaysISO(due, -n) <= today && today <= due && (await once(`bal-${n}:${b.id}`))) {
        const when = n === 0 ? 'today' : `on ${fmtDate(due, long)}`;
        if (b.source === 'asteria' && b.couple_user_id) {
          await notify(b.couple_user_id, `${gbp(left)} balance due to ${sup.name} ${when}`, coupleLink(b));
          await toUser(b.couple_user_id, `Balance due ${n === 0 ? 'today' : 'soon'} — ${sup.name}`, 'Your balance is due',
            `<p>The remaining balance of <b>${gbp(left)}</b> for ${escapeHtml(sup.name)} is due ${when}.</p>`, { href: coupleLink(b), label: 'Pay balance' });
        }
        await notify(sup.user_id, `${b.couple_name}: ${gbp(left)} balance due ${when}`, supLink(b));
        await toUser(sup.user_id, `Balance due ${when} — ${b.couple_name}`, 'Balance due',
          `<p>${escapeHtml(b.couple_name)}'s balance of <b>${gbp(left)}</b> for ${fmtDate(b.date, long)} is due ${when}.</p>`, { href: supLink(b), label: 'Open booking' });
        sent++;
        break;
      }
    }
    // one week to go
    if (b.status === 'deposit' || b.status === 'paid') {
      if (addDaysISO(b.date, -7) <= today && (await once(`week:${b.id}`))) {
        if (b.couple_user_id) await notify(b.couple_user_id, `One week to go! ${sup.name} is booked for ${fmtDate(b.date)}`, coupleLink(b));
        await notify(sup.user_id, `${b.couple_name}'s wedding is in a week (${fmtDate(b.date)})`, supLink(b));
        sent++;
      }
    }
  }
  return { checked: rows.length, sent };
}

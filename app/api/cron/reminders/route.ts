import { NextResponse } from 'next/server';
import { runReminders } from '@/platform/emails';
import { dbConfigured } from '@/platform/db';

export const dynamic = 'force-dynamic';

/**
 * Daily reminders (Vercel Cron, see vercel.json). Each reminder is only ever sent once, so extra calls do nothing harmful.
 * If CRON_SECRET is set in Vercel, only Vercel's scheduler (which sends it) can run this.
 */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (secret && req.headers.get('authorization') !== `Bearer ${secret}`) return NextResponse.json({ error: 'unauthorised' }, { status: 401 });
  if (!dbConfigured()) return NextResponse.json({ ok: false, reason: 'no database' });
  return NextResponse.json({ ok: true, ...(await runReminders()) });
}

import { currentUser } from '@/platform/auth';
import { couplesList } from '@/platform/couples';

/** Admin → Couples → Download spreadsheet (CSV opens in Excel, Numbers or Google Sheets). */
export async function GET(req: Request) {
  const u = await currentUser();
  if (!u || u.role !== 'admin') return new Response('Not allowed', { status: 403 });
  const q = new URL(req.url).searchParams.get('q') ?? '';
  const rows = await couplesList(q.slice(0, 100));
  const cell = (v: unknown) => { const t = v == null ? '' : String(v); return /[",\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t; };
  const iso = (d: Date | string | null) => (d ? new Date(d).toISOString().slice(0, 10) : '');
  const lines = [
    ['Couple', 'Email', 'Wedding date', 'Town', 'Region', 'Guests', 'Budget (£)', 'Guest list', 'In tracker', 'Waiting for', 'Joined', 'Last log-in', 'Status'],
    ...rows.map((r) => [r.name, r.email, r.date ?? '', r.town ?? '', r.region ?? '', r.guests ?? '', r.budget ?? '', r.guest_list, r.tracker, r.waiting ?? '', iso(r.created_at), iso(r.last_login), r.status]),
  ].map((l) => l.map(cell).join(','));
  return new Response('﻿' + lines.join('\r\n'), { headers: { 'content-type': 'text/csv; charset=utf-8', 'content-disposition': `attachment; filename="asteria-couples-${new Date().toISOString().slice(0, 10)}.csv"`, 'cache-control': 'no-store' } });
}

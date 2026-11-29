import Link from 'next/link';
import { db } from '@/platform/db';
import { requireUser } from '@/platform/auth';
import { Head, Shell, s } from '@/platform/ui';
import { fmtDate, gbp } from '@/platform/util';

export const metadata = { title: 'Payments' };
type P = { searchParams: Promise<Record<string, string | string[] | undefined>> };
const p2 = (pence: number) => '£' + (pence / 100).toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const KIND: Record<string, string> = { pass: 'Wedding Pass', featured: 'Featured', spotlight: 'Spotlight', renewal: 'Subscription renewal' };

export default async function Page({ searchParams }: P) {
  const sp = await searchParams;
  const u = await requireUser('admin');
  const tab = sp.t === 'asteria' ? 'asteria' : 'bookings';
  const sql = await db();
  const pays = tab === 'bookings' ? await sql<{ id: string; booking_id: string; created_at: Date; amount: number; refunded: number; kind: string; method: string; card: boolean; fee: number; fee_back: number; couple: string; supplier: string }[]>`
    select p.id, p.booking_id, p.created_at, p.amount, p.refunded, p.kind, p.method, (p.stripe_session is not null) as card, p.fee_pence as fee, p.fee_refunded_pence as fee_back, b.couple_name as couple, s.name as supplier
    from payments p join bookings b on b.id = p.booking_id join suppliers s on s.id = b.supplier_id order by p.created_at desc limit 400` : [];
  const own = tab === 'asteria' ? await sql<{ id: string; created_at: Date; kind: string; amount_pence: number; supplier: string | null; couple: string | null }[]>`
    select x.id, x.created_at, x.kind, x.amount_pence, s.name as supplier, u.name as couple
    from platform_payments x left join suppliers s on s.id = x.supplier_id left join users u on u.id = x.user_id order by x.created_at desc limit 400` : [];
  return (
    <Shell user={u} active="payments">
      <Head title="Payments" kicker="Every payment on the platform" />
      <div className={s.chips}>
        <Link href="?t=bookings" className={`${s.chip} ${tab === 'bookings' ? s.on : ''}`}>Booking payments</Link>
        <Link href="?t=asteria" className={`${s.chip} ${tab === 'asteria' ? s.on : ''}`}>Asteria income (plans, extras, passes)</Link>
      </div>
      <div className={`${s.card} ${s.tableWrap}`}>
        {tab === 'bookings' ? (
          <table className={s.table}>
            <thead><tr><th>Date</th><th>Booking</th><th>Type</th><th>Amount</th><th>Commission</th><th /></tr></thead>
            <tbody>
              {pays.map((p) => (
                <tr key={p.id}>
                  <td>{fmtDate(p.created_at)}</td>
                  <td>{p.couple} → {p.supplier}</td>
                  <td style={{ textTransform: 'capitalize' }}>{p.kind} · {p.card ? 'card via Asteria' : p.method}</td>
                  <td><b>{gbp(p.amount)}</b>{p.refunded > 0 && <><br /><small className={s.over}>{gbp(p.refunded)} refunded</small></>}</td>
                  <td>{p.card ? p2(p.fee - p.fee_back) : <span className={s.muted}>—</span>}</td>
                  <td><Link href={`/platform/doc/receipt/${p.id}`} target="_blank" className={s.muted}>Receipt</Link></td>
                </tr>
              ))}
              {!pays.length && <tr><td colSpan={6} className={s.empty}>No payments yet.</td></tr>}
            </tbody>
          </table>
        ) : (
          <table className={s.table}>
            <thead><tr><th>Date</th><th>What</th><th>Who</th><th>Amount</th></tr></thead>
            <tbody>
              {own.map((x) => (
                <tr key={x.id}>
                  <td>{fmtDate(x.created_at)}</td>
                  <td>{KIND[x.kind] ?? (x.kind.startsWith('plan:') ? `${x.kind.slice(5).replace(/^./, (c) => c.toUpperCase())} plan` : x.kind)}</td>
                  <td>{x.supplier || x.couple || '—'}</td>
                  <td><b>{p2(x.amount_pence)}</b></td>
                </tr>
              ))}
              {!own.length && <tr><td colSpan={4} className={s.empty}>No Asteria income yet.</td></tr>}
            </tbody>
          </table>
        )}
      </div>
    </Shell>
  );
}

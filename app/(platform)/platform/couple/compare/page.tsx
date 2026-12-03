import { needMarket } from '@/platform/market';
import Link from 'next/link';
import Icon from '@/components/Icon';
import { db } from '@/platform/db';
import { requireUser } from '@/platform/auth';
import { weddingFor } from '@/platform/data';
import { toggleCompare } from '@/platform/actions/couple';
import { adjust, pctFor, priceRules } from '@/platform/prices';
import { Submit } from '@/platform/client';
import { Flash, Head, Shell, s } from '@/platform/ui';
import { fmtDate, gbp, pkgTotal } from '@/platform/util';

export const metadata = { title: 'Compare packages' };
type P = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function Page({ searchParams }: P) {
  const sp = await searchParams;
  const u = await requireUser('couple');
  await needMarket();
  const w = await weddingFor(u.id);
  const guests = w?.guests ?? 100;
  const sql = await db();
  const rows = await sql<{ id: string; name: string; summary: string; price: number; per_guest: boolean; deposit: number; max_guests: number | null; hours: string; includes: string[]; supplier_id: string; supplier: string; category: string; region: string; capacity: number | null; rating: number | null }[]>`
    select k.id, k.name, k.summary, k.price, k.per_guest, k.deposit, k.max_guests, k.hours, k.includes, s.id as supplier_id, s.name as supplier, s.category, s.region, s.capacity,
      (select round(avg(r.rating)::numeric, 1)::float from reviews r where r.supplier_id = s.id and not r.hidden) as rating
    from compare_items c join packages k on k.id = c.package_id join suppliers s on s.id = k.supplier_id
    where c.user_id = ${u.id} and s.status = 'approved' order by c.created_at`;
  const cols = await Promise.all(rows.map(async (r) => {
    const total = adjust(pkgTotal(r, guests), pctFor(await priceRules(r.supplier_id), w?.date));
    const [busy] = w?.date ? await sql`select 1 from closed_dates where supplier_id = ${r.supplier_id} and date = ${w.date}
      union select 1 from bookings where supplier_id = ${r.supplier_id} and status in ('deposit','paid') and ${w.date}::date between date and coalesce(end_date, date)` : [];
    return { ...r, total, free: w?.date ? !busy : null };
  }));
  const cheapest = cols.length > 1 ? Math.min(...cols.map((c) => c.total)) : -1;
  const allIncludes = [...new Set(cols.flatMap((c) => c.includes))];
  const row = (label: string, f: (c: (typeof cols)[number]) => React.ReactNode) => <tr><td>{label}</td>{cols.map((c) => <td key={c.id}>{f(c)}</td>)}</tr>;

  return (
    <Shell user={u} active="compare">
      <Head title="Compare packages" kicker={`Side by side for ${guests} guests${w?.date ? ` on ${fmtDate(w.date)}` : ''}`}><Link href="/platform/couple/explore" className={`${s.btn} ${s.ghost} ${s.sm}`}>Find more</Link></Head>
      <Flash sp={sp} />
      {cols.length === 0 ? (
        <div className={`${s.card} ${s.empty}`}>Tap “Compare” on any package on a supplier’s page to add it here. You can compare up to 3 side by side.</div>
      ) : (
        <div className={`${s.card} ${s.tableWrap}`}>
          <table className={s.table}>
            <thead><tr><th />{cols.map((c) => <th key={c.id}><Link href={`/platform/couple/s/${c.supplier_id}`}>{c.supplier}</Link><br /><small className={s.muted}>{c.name}</small></th>)}</tr></thead>
            <tbody>
              {row('Total for your guests', (c) => <><b>{gbp(c.total)}</b>{c.total === cheapest && <><br /><span className={`${s.tag} ${s.t_ok}`}>Lowest price</span></>}</>)}
              {row('Price', (c) => (c.per_guest ? `${gbp(c.price)} per guest` : `${gbp(c.price)} fixed`))}
              {row('Deposit', (c) => `${c.deposit}% · ${gbp(Math.round((c.total * c.deposit) / 100))}`)}
              {row('Category', (c) => `${c.category}${c.region ? ` · ${c.region}` : ''}`)}
              {row('Guests', (c) => (c.max_guests || c.capacity ? `Up to ${c.max_guests ?? c.capacity}${(c.max_guests ?? c.capacity ?? 0) < guests ? ' ⚠️ fewer than yours' : ''}` : 'No limit given'))}
              {row('Hours', (c) => c.hours || '—')}
              {w?.date ? row(`Free on ${fmtDate(w.date, { day: 'numeric', month: 'short' })}`, (c) => (c.free ? '✓ Available' : '✕ Not available')) : null}
              {row('Rating', (c) => (c.rating ? `★ ${c.rating.toFixed(1)}` : 'No reviews yet'))}
              {allIncludes.map((x) => row(x, (c) => (c.includes.includes(x) ? <Icon name="check" /> : <span className={s.muted}>—</span>)))}
              <tr><td />{cols.map((c) => (
                <td key={c.id}>
                  <div className={s.btnRow}>
                    <Link href={`/platform/couple/s/${c.supplier_id}#enquire`} className={`${s.btn} ${s.sm}`}>Request</Link>
                    <form action={toggleCompare}><input type="hidden" name="package_id" value={c.id} /><Submit className={`${s.ghost} ${s.sm}`} pending="…">Remove</Submit></form>
                  </div>
                </td>
              ))}</tr>
            </tbody>
          </table>
        </div>
      )}
    </Shell>
  );
}

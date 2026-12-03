import Link from 'next/link';
import { requireUser } from '@/platform/auth';
import { couplesList } from '@/platform/couples';
import { Flash, Head, Shell, s } from '@/platform/ui';
import { fmtDate, fmtWhen, gbp } from '@/platform/util';

export const metadata = { title: 'Couples' };
type P = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function Page({ searchParams }: P) {
  const sp = await searchParams;
  const u = await requireUser('admin');
  const q = typeof sp.q === 'string' ? sp.q : '';
  const rows = await couplesList(q);
  const week = Date.now() - 7 * 864e5;
  const dated = rows.filter((r) => r.date).length;
  const guests = rows.reduce((t, r) => t + (r.guests ?? 0), 0);
  const budgets = rows.reduce((t, r) => t + (r.budget ?? 0), 0);
  return (
    <Shell user={u} active="couples">
      <Head title="Couples" kicker="Everyone who’s signed up to plan their wedding">
        <a href={`/admin/couples/export${q ? `?q=${encodeURIComponent(q)}` : ''}`} className={`${s.btn} ${s.ghost} ${s.sm}`} download>Download spreadsheet</a>
      </Head>
      <Flash sp={sp} />
      <div className={s.grid4}>
        <div className={`${s.card} ${s.kpi}`}><span>Couples signed up</span><b>{rows.length}</b><span>+{rows.filter((r) => +new Date(r.created_at) > week).length} this week</span></div>
        <div className={`${s.card} ${s.kpi}`}><span>With a wedding date</span><b>{dated}</b><span>actively planning</span></div>
        <div className={`${s.card} ${s.kpi}`}><span>Guests being planned for</span><b>{guests.toLocaleString('en-GB')}</b><span>across all weddings</span></div>
        <div className={`${s.card} ${s.kpi}`}><span>Combined budgets</span><b>{gbp(budgets)}</b><span>wedding spend on Asteria</span></div>
      </div>
      <form className={s.btnRow}><input name="q" defaultValue={q} className={s.input} placeholder="Search names, email or town" style={{ width: 260 }} aria-label="Search couples" /><button className={`${s.btn} ${s.ghost} ${s.sm}`}>Search</button>{q && <Link href="/admin/couples" className={s.muted}>Clear</Link>}</form>
      <div className={`${s.card} ${s.tableWrap}`}>
        <table className={s.table}>
          <thead><tr><th>Couple</th><th>Wedding</th><th>Guests</th><th>Budget</th><th>Using</th><th>Waiting for</th><th>Joined</th><th>Last log-in</th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}>
                <td><b>{r.name || '—'}</b><br /><small className={s.muted}>{r.email}</small>{r.status !== 'active' && <><br /><span className={`${s.tag} ${s.t_warn}`}>{r.status}</span></>}</td>
                <td>{r.date ? fmtDate(r.date) : <span className={s.muted}>No date yet</span>}<br /><small className={s.muted}>{[r.town, r.region].filter(Boolean).join(', ') || 'Location not set'}</small></td>
                <td>{r.guests || '—'}</td>
                <td>{r.budget ? gbp(r.budget) : '—'}</td>
                <td><small>{r.guest_list} on guest list<br />{r.tracker} in tracker</small></td>
                <td><small>{r.waiting || '—'}</small></td>
                <td style={{ whiteSpace: 'nowrap' }}>{fmtDate(r.created_at)}</td>
                <td style={{ whiteSpace: 'nowrap' }}>{r.last_login ? fmtWhen(r.last_login) : '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {!rows.length && <p className={s.empty}>{q ? 'No couples match that search.' : 'No couples have signed up yet.'}</p>}
      </div>
    </Shell>
  );
}

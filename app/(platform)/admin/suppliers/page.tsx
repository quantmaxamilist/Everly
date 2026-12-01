import Link from 'next/link';
import { db } from '@/platform/db';
import { requireUser } from '@/platform/auth';
import { deleteSupplier, purgeSupplier, restoreSupplier, setSupplierStatus, setSupplierFlags } from '@/platform/actions/admin';
import { ConfirmSubmit, Submit } from '@/platform/client';
import { Flash, Head, Shell, s } from '@/platform/ui';
import { PLANS, fmtDate, foundingUntil, planOf } from '@/platform/util';
import { setupOf, type Setup } from '@/platform/setup';
import type { Supplier } from '@/platform/data';

export const metadata = { title: 'Suppliers' };
type P = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function Page({ searchParams }: P) {
  const sp = await searchParams;
  const u = await requireUser('admin');
  const f = typeof sp.f === 'string' && ['pending', 'approved', 'suspended', 'deleted'].includes(sp.f) ? sp.f : 'all';
  const q = typeof sp.q === 'string' ? sp.q : '';
  const sql = await db();
  const rows = await sql<{ id: string; name: string; category: string; town: string; region: string; status: string; plan: string; featured: boolean; spotlight: boolean; email: string; created_at: Date; photos: number; packages: number; bookings: number; payouts_ready: boolean; plan_sub: string | null; featured_sub: string | null; spotlight_sub: string | null; approved_at: Date | null; deleted_at: Date | null; deleted_by: string | null; closed_enquiries: string[] }[]>`
    select s.id, s.name, s.category, s.town, s.region, s.status, s.plan, s.featured, s.spotlight, u.email, s.created_at, s.payouts_ready, s.plan_sub, s.featured_sub, s.spotlight_sub, s.approved_at, s.deleted_at, s.deleted_by, s.closed_enquiries,
      (select count(*)::int from photos p where p.supplier_id = s.id) as photos,
      (select count(*)::int from packages k where k.supplier_id = s.id) as packages,
      (select count(*)::int from bookings b where b.supplier_id = s.id and b.status in ('deposit','paid')) as bookings
    from suppliers s join users u on u.id = s.user_id
    where (case when ${f} = 'deleted' then s.deleted_at is not null else s.deleted_at is null and (${f} = 'all' or s.status = ${f}) end) and (${q} = '' or s.name ilike ${'%' + q + '%'} or u.email ilike ${'%' + q + '%'})
    order by s.deleted_at desc nulls last, (s.status = 'pending') desc, s.created_at desc`;
  const prog = new Map<string, Setup>(await Promise.all(rows.filter((r) => r.status === 'pending' && !r.deleted_at).map(async (r) => {
    const [full] = await sql<Supplier[]>`select * from suppliers where id = ${r.id}`;
    return [r.id, await setupOf(full)] as [string, Setup];
  })));
  return (
    <Shell user={u} active="suppliers">
      <Head title="Suppliers" kicker={`${rows.length} shown`} />
      <Flash sp={sp} />
      <div className={s.row}>
        <div className={s.chips}>{[['all', 'All'], ['pending', 'Waiting'], ['approved', 'Live'], ['suspended', 'Hidden'], ['deleted', 'Deleted']].map(([k, l]) => <Link key={k} href={`?f=${k}`} className={`${s.chip} ${f === k ? s.on : ''}`}>{l}</Link>)}</div>
        <form className={s.btnRow}><input type="hidden" name="f" value={f} /><input name="q" defaultValue={q} className={s.input} placeholder="Search name or email" style={{ width: 220 }} /><button className={`${s.btn} ${s.ghost} ${s.sm}`}>Search</button></form>
      </div>
      {f === 'deleted' && <p className={s.muted}>Deleted suppliers stay here so you can bring them back if it was a mistake. Restore puts their listing, login and any closed enquiries back exactly as they were.</p>}
      <div className={s.stack} style={{ gap: 12 }}>
        {rows.map((r) => r.deleted_at ? (
          <div key={r.id} className={s.card}>
            <div className={s.row}>
              <span><b className={s.h3}>{r.name}</b><br /><span className={s.muted}>{r.category} · {[r.town, r.region].filter(Boolean).join(', ') || 'No location'} · {r.email} · joined {fmtDate(r.created_at)}</span></span>
              <span className={`${s.tag} ${s.t_warn}`}>Deleted {fmtDate(r.deleted_at)}{r.deleted_by ? ` by ${r.deleted_by}` : ''}</span>
            </div>
            <span className={s.muted}>{r.photos} photos · {r.packages} packages{r.closed_enquiries.length ? ` · ${r.closed_enquiries.length} enquir${r.closed_enquiries.length === 1 ? 'y' : 'ies'} will reopen on restore` : ''}</span>
            <div className={s.btnRow}>
              <form action={restoreSupplier}><input type="hidden" name="id" value={r.id} /><Submit className={s.sm} pending="Restoring…">Restore</Submit></form>
              <form action={purgeSupplier}><input type="hidden" name="id" value={r.id} /><ConfirmSubmit className={`${s.ghost} ${s.sm}`} confirm="Yes, remove for good — can’t be undone">Delete for good</ConfirmSubmit></form>
            </div>
          </div>
        ) : (
          <div key={r.id} className={s.card}>
            <div className={s.row}>
              <span><b className={s.h3}><Link href={`/platform/couple/s/${r.id}`}>{r.name}</Link></b><br /><span className={s.muted}>{r.category} · {[r.town, r.region].filter(Boolean).join(', ') || 'No location'} · {r.email} · joined {fmtDate(r.created_at)}</span></span>
              <span className={`${s.tag} ${r.status === 'approved' ? s.t_ok : r.status === 'pending' ? (prog.get(r.id)?.submitted ? s.t_new : s.t_held) : s.t_warn}`}>{r.status === 'approved' ? 'Live' : r.status === 'pending' ? (prog.get(r.id)?.submitted ? 'Ready to approve' : `Still setting up · ${prog.get(r.id)?.pct ?? 0}%`) : 'Hidden'}</span>
            </div>
            <span className={s.muted}>{r.photos} photos · {r.packages} packages · {r.bookings} bookings · card payments {r.payouts_ready ? 'on' : 'off'} · {r.plan === 'founding' ? `Founding Partner${foundingUntil(r.approved_at) ? ` (free until ${fmtDate(foundingUntil(r.approved_at))})` : ''}` : `${planOf(r.plan).name}${r.plan_sub ? ' (paying)' : ' (set by admin)'}`}{r.featured ? ` · Featured${r.featured_sub ? ' (paying)' : ' (free)'}` : ''}{r.spotlight ? ` · Spotlight${r.spotlight_sub ? ' (paying)' : ' (free)'}` : ''}</span>
            <div className={s.btnRow}>
              {r.status !== 'approved' && <form action={setSupplierStatus}><input type="hidden" name="id" value={r.id} /><input type="hidden" name="status" value="approved" /><input type="hidden" name="back" value={`/admin/suppliers?f=${f}`} /><Submit className={s.sm} pending="…">Approve</Submit></form>}
              {r.status !== 'suspended' && <form action={setSupplierStatus}><input type="hidden" name="id" value={r.id} /><input type="hidden" name="status" value="suspended" /><input type="hidden" name="back" value={`/admin/suppliers?f=${f}`} /><Submit className={`${s.ghost} ${s.sm}`} pending="…">Hide</Submit></form>}
              <form action={setSupplierFlags} className={s.btnRow}>
                <input type="hidden" name="id" value={r.id} /><input type="hidden" name="back" value={`/admin/suppliers?f=${f}`} />
                <select name="plan" defaultValue={r.plan} className={s.input} style={{ width: 'auto', minHeight: 36, padding: '4px 10px', fontSize: '.82rem' }} aria-label="Plan">{PLANS.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
                <label className={s.check}><input type="checkbox" name="featured" defaultChecked={r.featured} />Featured</label>
                <label className={s.check}><input type="checkbox" name="spotlight" defaultChecked={r.spotlight} />Spotlight</label>
                <Submit className={`${s.ghost} ${s.sm}`} pending="…">Save</Submit>
              </form>
              <form action={deleteSupplier}><input type="hidden" name="id" value={r.id} /><input type="hidden" name="back" value={`/admin/suppliers?f=${f}`} /><ConfirmSubmit className={`${s.ghost} ${s.sm}`} confirm="Yes, delete">Delete</ConfirmSubmit></form>
            </div>
          </div>
        ))}
        {!rows.length && <div className={`${s.card} ${s.empty}`}>{f === 'deleted' ? 'Nothing deleted.' : 'No suppliers here.'}</div>}
      </div>
    </Shell>
  );
}

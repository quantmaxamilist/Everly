import Link from 'next/link';
import { db } from '@/platform/db';
import { requireUser } from '@/platform/auth';
import { saveBudgetPlan } from '@/platform/actions/tools';
import { BudgetPlanner } from '@/platform/BudgetPlanner';
import { BUDGET_SPLIT, OWN_STATUS, ownBooked, ownSuppliersOf } from '@/platform/tools';
import { bookingsForCouple, weddingFor } from '@/platform/data';
import { Flash, Head, Shell, StatusTag, s } from '@/platform/ui';
import { balanceDue, depositOf, fmtDate, gbp, isBooked } from '@/platform/util';

export const metadata = { title: 'Budget planner' };
type P = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function Page({ searchParams }: P) {
  const sp = await searchParams;
  const u = await requireUser('couple');
  const w = (await weddingFor(u.id))!;
  const sql = await db();
  const [all, own, [row]] = await Promise.all([bookingsForCouple(u.id), ownSuppliersOf(w.id), sql<{ split: Record<string, number> | null }[]>`select budget_split as split from weddings where id = ${w.id}`]);
  const bookings = all.filter((b) => b.status !== 'declined');
  const live = bookings.filter((b) => b.status !== 'cancelled');
  const ownBookedCost = own.filter(ownBooked).reduce((t, o) => t + o.cost, 0);
  const ownPending = own.filter((o) => !ownBooked(o)).reduce((t, o) => t + o.cost, 0);
  const committed = live.filter((b) => isBooked(b.status)).reduce((t, b) => t + b.total, 0) + ownBookedCost;
  const pending = live.filter((b) => !isBooked(b.status)).reduce((t, b) => t + b.total, 0) + ownPending;
  const paid = bookings.reduce((t, b) => t + b.paid, 0) + own.reduce((t, o) => t + o.paid, 0);
  const split = row?.split && Object.keys(row.split).length ? row.split : Object.fromEntries(BUDGET_SPLIT.map(([c, p]) => [c, Math.round((w.budget * p) / 100 / 10) * 10]));
  const spentOn = (cat: string) => live.filter((b) => b.category === cat && isBooked(b.status)).reduce((t, b) => t + b.total, 0) + own.filter((o) => o.category === cat && ownBooked(o)).reduce((t, o) => t + o.cost, 0);
  const lines = BUDGET_SPLIT.map(([c]) => ({ cat: c, amount: split[c] ?? 0, spent: spentOn(c) }));
  const over = committed + pending > w.budget;
  const schedule = live.flatMap((b) => [
    { b, label: 'Deposit', amount: depositOf(b), due: b.contract_signed_at ? fmtDate(b.contract_signed_at) : 'When you sign', done: b.paid >= depositOf(b) && b.status !== 'enquiry' },
    { b, label: 'Final balance', amount: Math.max(0, b.total - depositOf(b)), due: fmtDate(balanceDue(b)), done: b.paid >= b.total && b.total > 0 },
  ]).filter((x) => x.b.status !== 'enquiry');
  return (
    <Shell user={u} active="budget">
      <Head title="Budget planner" kicker="Plan your spend, then track deposits, balances and due dates" />
      <Flash sp={sp} />
      <div className={s.grid4}>
        <div className={`${s.card} ${s.kpi}`}><span>Budget</span><b>{gbp(w.budget)}</b></div>
        <div className={`${s.card} ${s.kpi}`}><span>Booked</span><b>{gbp(committed)}</b></div>
        <div className={`${s.card} ${s.kpi}`}><span>Paid so far</span><b>{gbp(paid)}</b></div>
        <div className={`${s.card} ${s.kpi}`}><span>Still to pay</span><b>{gbp(Math.max(0, committed - paid))}</b></div>
      </div>
      <div className={s.card}>
        <div className={s.row}><b>Booked + in progress: {gbp(committed + pending)}</b><span className={over ? s.over : s.muted}>{over ? `${gbp(committed + pending - w.budget)} over budget` : `${gbp(w.budget - committed - pending)} left`}</span></div>
        <div className={s.bar}><span style={{ width: `${Math.min(100, ((committed + pending) / Math.max(1, w.budget)) * 100)}%`, background: over ? '#a8412a' : undefined }} /></div>
      </div>
      <div className={s.card} id="planner">
        <div className={s.row}><b className={s.h3}>Budget calculator</b><span className={s.muted}>Split your budget across everything you need</span></div>
        <BudgetPlanner budget={w.budget} guests={w.guests} lines={lines} typical={BUDGET_SPLIT} action={saveBudgetPlan} />
      </div>
      <div className={s.split}>
        <div className={s.card}>
          <b className={s.h3}>By supplier</b>
          <div className={s.tableWrap}>
            <table className={s.table}>
              <thead><tr><th>Supplier</th><th>Status</th><th>Total</th><th>Paid</th><th>To pay</th></tr></thead>
              <tbody>{bookings.map((b) => <tr key={b.id}><td><Link href={`/platform/couple/bookings/${b.id}`}>{b.supplier_name}</Link><br /><small className={s.muted}>{b.category}</small></td><td><StatusTag status={b.status} side="couple" /></td><td>{gbp(b.total)}</td><td>{gbp(b.paid)}</td><td>{b.status === 'cancelled' ? '—' : gbp(Math.max(0, b.total - b.paid))}</td></tr>)}
                {own.map((o) => <tr key={o.id}><td><Link href={`/platform/couple/suppliers#c-${o.category.toLowerCase().replace(/[^a-z]+/g, '-')}`}>{o.name}</Link><br /><small className={s.muted}>{o.category} · your tracker</small></td><td><span className={`${s.tag} ${s['t_' + OWN_STATUS[o.status].tone]}`}>{OWN_STATUS[o.status].label}</span></td><td>{gbp(o.cost)}</td><td>{gbp(o.paid)}</td><td>{gbp(Math.max(0, o.cost - o.paid))}</td></tr>)}</tbody>
            </table>
            {!bookings.length && !own.length && <p className={s.empty}>Costs appear here as you add suppliers — <Link href="/platform/couple/suppliers">add them in your supplier tracker</Link>.</p>}
          </div>
        </div>
        <div className={s.card}>
          <b className={s.h3}>Payment schedule</b>
          <ul className={s.lines}>{schedule.map((x) => <li key={x.b.id + x.label}><span>{x.b.supplier_name}<br /><small className={s.muted}>{x.label} · {x.done ? 'Paid ✓' : x.due}</small></span><b>{gbp(x.amount)}</b></li>)}
            {own.filter((o) => o.cost > o.paid && ownBooked(o)).map((o) => <li key={o.id}><span>{o.name}<br /><small className={s.muted}>{o.due ? `Next payment · ${fmtDate(o.due)}` : 'Balance to pay'}</small></span><b>{gbp(o.cost - o.paid)}</b></li>)}
            {!schedule.length && !own.some((o) => o.cost > o.paid && ownBooked(o)) && <li className={s.muted}>Payments appear once suppliers send contracts, or when you add them to your tracker.</li>}</ul>
          <p className={s.muted} style={{ fontSize: '.76rem' }}>Pay suppliers directly for now — they confirm each payment here. Card payments through Asteria are coming.</p>
        </div>
      </div>
    </Shell>
  );
}

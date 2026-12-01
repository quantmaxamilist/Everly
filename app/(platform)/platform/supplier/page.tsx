import Link from 'next/link';
import { redirect } from 'next/navigation';
import { requireUser } from '@/platform/auth';
import { db } from '@/platform/db';
import { bookingsForSupplier, notificationsFor, photosOf, packagesOf, supplierFor } from '@/platform/data';
import { Flash, Head, Shell, StatusTag, s } from '@/platform/ui';
import { setupOf } from '@/platform/setup';
import { addDaysISO, balanceDue, daysUntil, depositOf, fmtDate, fmtWhen, gbp, isBooked, planOf, todayISO } from '@/platform/util';

/** Stripe's standard UK card rate, used only to estimate processing fees (the exact fees are in the supplier's Stripe dashboard). */
const cardFee = (pounds: number) => pounds * 0.015 + 0.2;
const PERIODS = [['month', 'This month'], ['year', 'This year'], ['12m', 'Last 12 months'], ['all', 'All time'], ['custom', 'Dates…']] as const;

export const metadata = { title: 'Dashboard' };
type P = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function Page({ searchParams }: P) {
  const sp = await searchParams;
  const u = await requireUser('supplier');
  const sup = await supplierFor(u.id);
  if (!sup) redirect('/platform/login');
  const [bookings, notes, photos, pkgs, st] = await Promise.all([bookingsForSupplier(sup.id), notificationsFor(u.id, 6), photosOf(sup.id), packagesOf(sup.id), setupOf(sup)]);
  const today = todayISO();
  const year = today.slice(0, 4);
  const open = bookings.filter((b) => b.status === 'enquiry');
  const contracts = bookings.filter((b) => b.status === 'contract');
  const booked = bookings.filter((b) => isBooked(b.status));
  const upcoming = booked.filter((b) => b.date >= today).slice(0, 6);
  const yearValue = booked.filter((b) => b.date.startsWith(year)).reduce((t, b) => t + b.total, 0);
  const received = booked.reduce((t, b) => t + b.paid, 0);
  const plan = planOf(sup.plan);
  const asteriaValue = booked.filter((b) => b.source === 'asteria' && b.date.startsWith(year)).reduce((t, b) => t + b.total, 0);
  const dues = [
    ...contracts.filter((b) => b.contract_signed_at).map((b) => ({ b, kind: 'Deposit', amount: Math.max(0, depositOf(b) - b.paid), due: today })),
    ...booked.filter((b) => b.total > b.paid).map((b) => ({ b, kind: 'Final payment', amount: b.total - b.paid, due: balanceDue(b) })),
  ].filter((d) => d.amount > 0 && daysUntil(d.due) <= 28).sort((a, b) => a.due.localeCompare(b.due));
  // ---- income for a chosen period ----
  const per = PERIODS.some(([k]) => k === sp.p) ? (sp.p as string) : 'year';
  const iso = (v: unknown) => (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : '');
  const [from, to] = per === 'month' ? [today.slice(0, 7) + '-01', today] : per === 'year' ? [year + '-01-01', today] : per === '12m' ? [addDaysISO(today, -365), today]
    : per === 'custom' ? [iso(sp.from) || year + '-01-01', iso(sp.to) || today] : ['2000-01-01', today];
  const sql = await db();
  const pays = await sql<{ amount: number; refunded: number; method: string; fee: number; fee_back: number; card: boolean }[]>`
    select p.amount, p.refunded, p.method, p.fee_pence as fee, p.fee_refunded_pence as fee_back, (p.stripe_session is not null) as card
    from payments p join bookings b on b.id = p.booking_id
    where b.supplier_id = ${sup.id} and p.created_at::date between ${from}::date and ${to}::date`;
  const inc = pays.reduce((a, p) => {
    const net = p.amount - p.refunded;
    a.received += net;
    if (p.card) { a.card += net; a.commission += (p.fee - p.fee_back) / 100; a.processing += net > 0 ? cardFee(net) : 0; }
    return a;
  }, { received: 0, card: 0, commission: 0, processing: 0 });
  const bookedIn = booked.filter((b) => b.date >= from && b.date <= to);
  const p2 = (n: number) => '£' + n.toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  const checklist = [
    { done: photos.length >= 3, t: 'Add at least 3 photos' },
    { done: pkgs.length > 0, t: 'Add a package with prices' },
    { done: sup.about.length > 80, t: 'Write about your business' },
  ];

  return (
    <Shell user={u} active="dash">
      <Head title={sup.name} kicker={`${sup.category || 'Category not set'} · ${sup.town || sup.region || 'Location not set'}`}>
        <Link href="/platform/supplier/listing" className={`${s.btn} ${s.ghost} ${s.sm}`}>Edit listing</Link>
      </Head>
      <Flash sp={sp} />
      {!st.submitted && sup.status !== 'approved' && (
        <div className={s.cardDark}>
          <div className={s.row}><b style={{ fontSize: '1.1rem' }}>Your listing is {st.pct}% ready</b><span className={s.muted}>Step {Math.max(2, ['business', 'about', 'photos', 'packages', 'extras', 'contact', 'review'].indexOf(st.next) + 2)} of 8</span></div>
          <div className={s.bar} style={{ background: 'rgba(255,255,255,.15)' }}><span style={{ width: `${Math.max(3, st.pct)}%`, background: '#e4e4d5' }} /></div>
          <span className={s.muted}>Finish setting up and submit it — Asteria approves every listing before couples can see it.</span>
          <div className={s.btnRow}><Link href="/platform/supplier/setup" className={`${s.btn} ${s.sm}`} style={{ background: '#f4efe8', color: '#2a2a1e' }}>Continue setting up</Link><Link href="/platform/supplier/tour" className={`${s.btn} ${s.sm}`} style={{ background: 'transparent', borderColor: 'rgba(244,239,232,.4)', color: '#f4efe8' }}>Take the tour</Link></div>
        </div>
      )}
      {st.submitted && !sup.tour_done_at && (
        <div className={s.notice} style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}><span style={{ flex: 1, minWidth: 200 }}><b>New to Asteria?</b> A 2-minute tour shows you the features you’ll use every week.</span><Link href="/platform/supplier/tour" className={`${s.btn} ${s.sm}`}>Take the tour</Link></div>
      )}
      {sup.status === 'pending' && st.submitted && <div className={s.notice}><b>Your listing is waiting for approval.</b> Asteria checks every supplier before couples can see them. {checklist.some((c) => !c.done) && <>Meanwhile: {checklist.filter((c) => !c.done).map((c) => c.t.toLowerCase()).join(', ')}.</>}</div>}
      {sup.status === 'suspended' && <div className={s.alert}>Your listing is hidden from couples. Contact hello@asteria-events.com.</div>}
      <div className={s.grid4}>
        <Link href="/platform/supplier/enquiries" className={`${s.card} ${s.kpi}`} style={{ textDecoration: 'none' }}><span>New enquiries</span><b>{open.length}</b><span>{contracts.length} contract{contracts.length === 1 ? '' : 's'} out</span></Link>
        <div className={`${s.card} ${s.kpi}`}><span>Weddings booked</span><b>{booked.length}</b><span>{upcoming.length} coming up</span></div>
        <div className={`${s.card} ${s.kpi}`}><span>Booked value {year}</span><b>{gbp(yearValue)}</b><span>{gbp(asteriaValue)} through Asteria</span></div>
        <div className={`${s.card} ${s.kpi}`}><span>Received so far</span><b>{gbp(received)}</b><span>across all bookings</span></div>
      </div>
      <div className={s.card} id="income">
        <div className={s.row}>
          <b className={s.h3}>Income</b>
          <div className={s.chips}>{PERIODS.map(([k, l]) => <Link key={k} href={`?p=${k}#income`} className={`${s.chip} ${per === k ? s.on : ''}`}>{l}</Link>)}</div>
        </div>
        {per === 'custom' && (
          <form className={s.btnRow} method="get">
            <input type="hidden" name="p" value="custom" />
            <label className={s.muted}>From <input type="date" name="from" defaultValue={from} className={s.input} style={{ width: 'auto', minHeight: 36 }} /></label>
            <label className={s.muted}>To <input type="date" name="to" defaultValue={to} className={s.input} style={{ width: 'auto', minHeight: 36 }} /></label>
            <button className={`${s.btn} ${s.sm}`}>Show</button>
          </form>
        )}
        <span className={s.muted} style={{ fontSize: '.8rem' }}>{fmtDate(from)} – {fmtDate(to)}</span>
        <div className={s.grid4}>
          <div className={s.kpi}><span>Received</span><b>{p2(inc.received)}</b><span>{p2(inc.card)} by card through Asteria</span></div>
          <div className={s.kpi}><span>Asteria commission</span><b>−{p2(inc.commission)}</b><span>on card payments only</span></div>
          <div className={s.kpi}><span>Card processing (est.)</span><b>−{p2(inc.processing)}</b><span>Stripe, 1.5% + 20p per payment</span></div>
          <div className={s.kpi}><span>Your income</span><b>{p2(inc.received - inc.commission - inc.processing)}</b><span>{bookedIn.length} wedding{bookedIn.length === 1 ? '' : 's'} in this period · {gbp(bookedIn.reduce((t, b) => t + b.total, 0))} booked</span></div>
        </div>
      </div>
      <div className={s.split}>
        <div className={s.stack} style={{ gap: 16 }}>
          <div className={s.card}>
            <div className={s.row}><b className={s.h3}>Needs a reply</b><Link href="/platform/supplier/enquiries" className={s.muted}>All →</Link></div>
            <div className={s.list}>
              {open.slice(0, 5).map((b) => (
                <Link key={b.id} href={`/platform/supplier/enquiries/${b.id}`} className={s.li}>
                  <span><b>{b.couple_name}</b><small>{fmtDate(b.date)} · {b.guests} guests · {b.package_name} · {fmtWhen(b.created_at)}</small></span>
                  <StatusTag status={b.status} side="supplier" />
                </Link>
              ))}
              {!open.length && <p className={s.empty}>All caught up.</p>}
            </div>
          </div>
          <div className={s.card}>
            <b className={s.h3}>Upcoming weddings</b>
            <div className={s.list}>
              {upcoming.map((b) => (
                <Link key={b.id} href={`/platform/supplier/enquiries/${b.id}`} className={s.li}>
                  <span><b>{b.couple_name}</b><small>{fmtDate(b.date, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })} · {b.guests} guests · {b.source === 'direct' ? 'Direct' : 'Asteria'}</small></span>
                  <span className={s.muted}>{gbp(b.total)}</span>
                </Link>
              ))}
              {!upcoming.length && <p className={s.empty}>No upcoming weddings yet.</p>}
            </div>
          </div>
        </div>
        <div className={s.stack} style={{ gap: 16 }}>
          <div className={s.cardDark}>
            <span className={s.muted}>Payments due in the next 4 weeks</span>
            <b className={s.big}>{gbp(dues.reduce((t, d) => t + d.amount, 0))}</b>
            <ul className={s.lines} style={{ fontSize: '.84rem' }}>
              {dues.slice(0, 5).map((d) => <li key={d.b.id + d.kind}><span>{d.b.couple_name}<br /><small className={s.muted}>{d.kind} · {daysUntil(d.due) <= 0 ? 'due now' : `due ${fmtDate(d.due, { day: 'numeric', month: 'short' })}`}</small></span><span>{gbp(d.amount)}</span></li>)}
              {!dues.length && <li className={s.muted}>Nothing due.</li>}
            </ul>
          </div>
          <div className={s.card}>
            <b className={s.h3}>Updates</b>
            <div className={s.list}>
              {notes.map((n) => <Link key={n.id} href={n.link || '#'} className={s.li}><span><span style={{ fontSize: '.88rem' }}>{n.body}</span><small>{fmtWhen(n.created_at)}</small></span><span /></Link>)}
              {!notes.length && <p className={s.empty}>Nothing new.</p>}
            </div>
          </div>
          <div className={s.card}>
            <b className={s.h3}>Your plan</b>
            <p><b>{plan.name}</b> · {Math.round(plan.rate * 100)}% commission on Asteria bookings</p>
            <p className={s.muted}>Commission on {year} Asteria bookings so far: {gbp(asteriaValue * plan.rate)}</p>
            <Link href="/platform/supplier/account" className={`${s.btn} ${s.ghost} ${s.sm}`} style={{ justifySelf: 'start' }}>Plan & account</Link>
          </div>
        </div>
      </div>
    </Shell>
  );
}

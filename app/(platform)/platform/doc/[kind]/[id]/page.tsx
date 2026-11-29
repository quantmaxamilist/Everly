import { notFound } from 'next/navigation';
import Logo from '@/components/Logo';
import { db } from '@/platform/db';
import { requireUser } from '@/platform/auth';
import { bookingById, supplierById } from '@/platform/data';
import { PrintButton } from '@/platform/client';
import { balanceDue, depositOf, fmtDate, gbp } from '@/platform/util';
import d from './doc.module.css';

export const metadata = { title: 'Document' };
type P = { params: Promise<{ kind: string; id: string }> };
const long = { day: 'numeric', month: 'long', year: 'numeric' } as const;

/** Printable contract, booking confirmation or payment receipt (couple, supplier or admin only). */
export default async function Page({ params }: P) {
  const { kind, id } = await params;
  const u = await requireUser(['couple', 'supplier', 'admin']);
  const sql = await db();
  let bookingId = id;
  let pay: { id: string; amount: number; kind: string; method: string; reference: string; refunded: number; created_at: Date } | undefined;
  if (kind === 'receipt') {
    if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
    [pay] = await sql<NonNullable<typeof pay>[]>`select id, booking_id, amount, kind, method, reference, refunded, created_at from payments where id = ${id}`;
    if (!pay) notFound();
    bookingId = (pay as unknown as { booking_id: string }).booking_id;
  } else if (kind !== 'contract' && kind !== 'confirmation') notFound();
  const b = await bookingById(bookingId);
  if (!b) notFound();
  const sup = (await supplierById(b.supplier_id))!;
  const allowed = u.role === 'admin' || b.couple_user_id === u.id || sup.user_id === u.id;
  if (!allowed) notFound();
  if (kind === 'contract' && !b.contract_sent_at) notFound();
  const extras = Array.isArray(b.extras) ? b.extras : [];
  const [su] = await sql<{ email: string }[]>`select email from users where id = ${sup.user_id}`;
  const title = kind === 'contract' ? 'Booking contract' : kind === 'confirmation' ? 'Booking confirmation' : 'Payment receipt';

  return (
    <main className={d.page}>
      <div className={d.bar}><PrintButton /></div>
      <article className={d.doc}>
        <header className={d.head}>
          <Logo height={26} />
          <div className={d.ref}><b>{title}</b><span>Ref A-{b.ref_no}{pay ? ` · ${pay.id.slice(0, 8).toUpperCase()}` : ''}</span><span>{fmtDate(pay?.created_at ?? new Date(), long)}</span></div>
        </header>

        <section className={d.parties}>
          <div><small>Supplier</small><b>{sup.name}</b><span>{[sup.town, sup.region].filter(Boolean).join(', ')}</span><span>{su?.email}{sup.phone ? ` · ${sup.phone}` : ''}</span></div>
          <div><small>Couple</small><b>{b.couple_name}</b><span>{b.couple_email}{b.couple_phone ? ` · ${b.couple_phone}` : ''}</span></div>
        </section>

        {pay && (
          <section className={d.box}>
            <div className={d.big}><small>Amount received</small><b>{gbp(pay.amount)}</b></div>
            <table className={d.t}><tbody>
              <tr><td>Payment</td><td>{pay.kind}</td></tr>
              <tr><td>Method</td><td>{pay.method === 'card' ? 'Card, through Asteria (Stripe)' : pay.method}</td></tr>
              {pay.reference && <tr><td>Reference</td><td>{pay.reference}</td></tr>}
              {pay.refunded > 0 && <tr><td>Refunded</td><td>{gbp(pay.refunded)}</td></tr>}
              <tr><td>Paid to date on this booking</td><td>{gbp(b.paid)} of {gbp(b.total)}</td></tr>
            </tbody></table>
          </section>
        )}

        <section>
          <h2>Booking</h2>
          <table className={d.t}><tbody>
            <tr><td>Wedding date</td><td>{fmtDate(b.date, { weekday: 'long', ...long })}</td></tr>
            <tr><td>Guests</td><td>{b.guests || '—'}</td></tr>
            <tr><td>Package</td><td>{b.package_name}</td></tr>
            {extras.map((x, i) => <tr key={i}><td>Extra</td><td>{x.name} · {gbp(x.price)}</td></tr>)}
            <tr className={d.total}><td>Total</td><td>{gbp(b.total)}</td></tr>
            <tr><td>Deposit ({b.deposit_pct}%)</td><td>{gbp(depositOf(b))}</td></tr>
            <tr><td>Balance due by</td><td>{fmtDate(balanceDue(b), long)}</td></tr>
            {kind === 'confirmation' && <tr><td>Status</td><td>{b.status === 'paid' ? 'Booked · fully paid' : 'Booked · date held'} ({gbp(b.paid)} paid)</td></tr>}
          </tbody></table>
        </section>

        {kind === 'contract' && (
          <>
            <section>
              <h2>Terms</h2>
              <div className={d.terms}>{b.contract_terms}</div>
            </section>
            <section className={d.sign}>
              <div><small>Signed by the couple</small><b>{b.contract_signed_at ? b.signed_name || b.couple_name : 'Not signed yet'}</b>{b.contract_signed_at && <span>Signed online on {fmtDate(b.contract_signed_at, long)}</span>}</div>
              <div><small>Issued by the supplier</small><b>{sup.name}</b>{b.contract_sent_at && <span>Sent on {fmtDate(b.contract_sent_at, long)}</span>}</div>
            </section>
          </>
        )}
        {kind === 'confirmation' && <p className={d.note}>Your date is held with {sup.name}. Keep this confirmation with your signed contract.</p>}
        <footer className={d.foot}>This contract is between {sup.name} and {b.couple_name}. Asteria Events Ltd provides the platform used to arrange it · asteria-events.com</footer>
      </article>
    </main>
  );
}

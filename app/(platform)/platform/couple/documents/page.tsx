import { needMarket } from '@/platform/market';
import Link from 'next/link';
import Icon from '@/components/Icon';
import { db } from '@/platform/db';
import { requireUser } from '@/platform/auth';
import { bookingsForCouple } from '@/platform/data';
import { Head, Shell, s } from '@/platform/ui';
import { fmtDate, gbp, isBooked } from '@/platform/util';

export const metadata = { title: 'Documents' };

export default async function Page() {
  const u = await requireUser('couple');
  await needMarket();
  const bookings = await bookingsForCouple(u.id);
  const sql = await db();
  const pays = await sql<{ id: string; booking_id: string; amount: number; kind: string; created_at: Date }[]>`
    select p.id, p.booking_id, p.amount, p.kind, p.created_at from payments p join bookings b on b.id = p.booking_id where b.couple_user_id = ${u.id} order by p.created_at desc`;
  const withDocs = bookings.filter((b) => b.contract_sent_at || pays.some((p) => p.booking_id === b.id));
  return (
    <Shell user={u} active="documents">
      <Head title="Documents" kicker="Contracts, confirmations and receipts" />
      {withDocs.length ? (
        <div className={s.stack} style={{ gap: 12 }}>
          {withDocs.map((b) => (
            <div key={b.id} className={s.card}>
              <div className={s.row}><b className={s.h3}>{b.supplier_name}</b><span className={s.muted}>{b.category} · {fmtDate(b.date)}</span></div>
              <div className={s.list}>
                {b.contract_sent_at && <Link href={`/platform/doc/contract/${b.id}`} target="_blank" className={s.li}><span><b>Contract</b><small>{b.contract_signed_at ? `Signed ${fmtDate(b.contract_signed_at)}` : 'Waiting for your signature'}</small></span><Icon name="arrow" /></Link>}
                {isBooked(b.status) && <Link href={`/platform/doc/confirmation/${b.id}`} target="_blank" className={s.li}><span><b>Booking confirmation</b><small>{b.package_name} · {gbp(b.total)}</small></span><Icon name="arrow" /></Link>}
                {pays.filter((p) => p.booking_id === b.id).map((p) => <Link key={p.id} href={`/platform/doc/receipt/${p.id}`} target="_blank" className={s.li}><span><b>Receipt · {gbp(p.amount)}</b><small>{p.kind} · {fmtDate(p.created_at)}</small></span><Icon name="arrow" /></Link>)}
              </div>
            </div>
          ))}
        </div>
      ) : <div className={`${s.card} ${s.empty}`}>Contracts, booking confirmations and payment receipts will appear here once suppliers send them.</div>}
    </Shell>
  );
}

import Link from 'next/link';
import Icon from '@/components/Icon';
import { requireUser } from '@/platform/auth';
import { bookingsForCouple, weddingFor } from '@/platform/data';
import { deleteOwnSupplier, saveOwnSupplier } from '@/platform/actions/tools';
import { categoryCounts, ownBooked, ownSuppliersOf, OWN_STATUS, TRACK_CATS, type OwnSupplier } from '@/platform/tools';
import { ConfirmSubmit, Submit } from '@/platform/client';
import { Flash, Head, Shell, StatusTag, s } from '@/platform/ui';
import { CAT_ICON, fmtDate, gbp, isBooked } from '@/platform/util';
import { marketOpen } from '@/platform/market';

export const metadata = { title: 'Supplier tracker' };
type P = { searchParams: Promise<Record<string, string | string[] | undefined>> };
const slug = (c: string) => 'c-' + c.toLowerCase().replace(/[^a-z]+/g, '-');
const ONE: Record<string, string> = { Venues: 'venue', Photographers: 'photographer', Videographers: 'videographer', Catering: 'caterer', Florists: 'florist', Music: 'band or DJ', Cakes: 'cake maker', 'Hair & make-up': 'hair & make-up artist', Bridalwear: 'bridalwear shop', 'Styling & decor': 'stylist', Stationery: 'stationer', Transport: 'transport company', Rings: 'jeweller', Other: 'supplier' };

function OwnForm({ cat, o }: { cat: string; o?: OwnSupplier }) {
  const id = o?.id ?? slug(cat);
  return (
    <form action={saveOwnSupplier} className={s.form}>
      <input type="hidden" name="category" value={cat} />
      {o && <input type="hidden" name="id" value={o.id} />}
      <div className={s.f2}>
        <div className={s.field}><label htmlFor={`n-${id}`}>Supplier name</label><input id={`n-${id}`} name="name" className={s.input} defaultValue={o?.name} required placeholder={cat === 'Venues' ? 'e.g. The Old Barn' : 'Business name'} /></div>
        <div className={s.field}><label htmlFor={`st-${id}`}>Status</label><select id={`st-${id}`} name="status" className={s.input} defaultValue={o?.status ?? 'researching'}>{Object.entries(OWN_STATUS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</select></div>
        <div className={s.field}><label htmlFor={`c-${id}`}>Total cost (£)</label><input id={`c-${id}`} name="cost" inputMode="numeric" className={s.input} defaultValue={o?.cost || ''} placeholder="Quote or price" /></div>
        <div className={s.field}><label htmlFor={`p-${id}`}>Paid so far (£)</label><input id={`p-${id}`} name="paid" inputMode="numeric" className={s.input} defaultValue={o?.paid || ''} /></div>
        <div className={s.field}><label htmlFor={`d-${id}`}>Next payment due <small>(optional)</small></label><input id={`d-${id}`} name="due" type="date" className={s.input} defaultValue={o?.due ?? ''} /></div>
        <div className={s.field}><label htmlFor={`ct-${id}`}>Contact <small>(phone, email or website)</small></label><input id={`ct-${id}`} name="contact" className={s.input} defaultValue={o?.contact} /></div>
      </div>
      <div className={s.field}><label htmlFor={`no-${id}`}>Notes</label><textarea id={`no-${id}`} name="notes" className={s.input} defaultValue={o?.notes} placeholder="What’s included, questions to ask, how you found them…" style={{ minHeight: 70 }} /></div>
      <Submit className={s.sm}>{o ? 'Save changes' : 'Add to tracker'}</Submit>
    </form>
  );
}

export default async function Page({ searchParams }: P) {
  const sp = await searchParams;
  const u = await requireUser('couple');
  const w = (await weddingFor(u.id))!;
  const [own, bookings, counts, market] = await Promise.all([ownSuppliersOf(w.id), bookingsForCouple(u.id), categoryCounts(), marketOpen()]);
  const live = bookings.filter((b) => b.status !== 'declined' && b.status !== 'cancelled');
  const bookedCats = new Set([...live.filter((b) => isBooked(b.status)).map((b) => b.category), ...own.filter(ownBooked).map((o) => o.category)]);
  const cost = live.filter((b) => isBooked(b.status)).reduce((t, b) => t + b.total, 0) + own.filter(ownBooked).reduce((t, o) => t + o.cost, 0);
  const paid = live.reduce((t, b) => t + b.paid, 0) + own.reduce((t, o) => t + o.paid, 0);
  const shown = TRACK_CATS.filter((c) => c !== 'Other' || own.some((o) => o.category === 'Other'));

  return (
    <Shell user={u} active="mysuppliers">
      <Head title="Supplier tracker" kicker="Every supplier for your day in one place — whether you found them on Asteria or anywhere else" />
      <Flash sp={sp} />
      <div className={s.grid4}>
        <div className={`${s.card} ${s.kpi}`}><span>Booked</span><b>{bookedCats.size} of {TRACK_CATS.length - 1}</b><span>categories sorted</span></div>
        <div className={`${s.card} ${s.kpi}`}><span>Booked cost</span><b>{gbp(cost)}</b><span>of {gbp(w.budget)} budget</span></div>
        <div className={`${s.card} ${s.kpi}`}><span>Paid so far</span><b>{gbp(paid)}</b><span>deposits & payments</span></div>
        <div className={`${s.card} ${s.kpi}`}><span>Still to pay</span><b>{gbp(Math.max(0, cost - paid))}</b><span>across booked suppliers</span></div>
      </div>
      <div className={s.stack} style={{ gap: 12 }}>
        {shown.map((cat) => {
          const mine = own.filter((o) => o.category === cat);
          const theirs = live.filter((b) => b.category === cat);
          const onAsteria = market ? counts[cat] ?? 0 : 0;
          const isCat = cat !== 'Rings' && cat !== 'Other';
          return (
            <div key={cat} id={slug(cat)} className={s.card}>
              <div className={s.row}>
                <b className={s.h3} style={{ display: 'flex', alignItems: 'center', gap: 10 }}><Icon name={CAT_ICON[cat] ?? (cat === 'Rings' ? 'heart' : 'sparkle')} />{cat}</b>
                {bookedCats.has(cat) ? <span className={`${s.tag} ${s.t_ok}`}>Booked ✓</span> : mine.length || theirs.length ? <span className={`${s.tag} ${s.t_held}`}>In progress</span> : <span className={`${s.tag} ${s.t_off}`}>Not started</span>}
              </div>
              {(theirs.length > 0 || mine.length > 0) && (
                <div className={s.list}>
                  {theirs.map((b) => (
                    <Link key={b.id} href={`/platform/couple/bookings/${b.id}`} className={s.li}>
                      <span><b>{b.supplier_name}</b><small>Booked through Asteria · {gbp(b.total)} · {gbp(b.paid)} paid</small></span>
                      <StatusTag status={b.status} side="couple" />
                    </Link>
                  ))}
                  {mine.map((o) => (
                    <div key={o.id} className={s.li} style={{ gridTemplateColumns: '1fr' }}>
                      <div className={s.row}>
                        <span><b>{o.name}</b><br /><small className={s.muted}>{[o.cost ? `${gbp(o.cost)}` : 'No price yet', o.paid ? `${gbp(o.paid)} paid` : '', o.due ? `next payment ${fmtDate(o.due)}` : '', o.contact].filter(Boolean).join(' · ')}</small></span>
                        <span className={`${s.tag} ${s['t_' + OWN_STATUS[o.status].tone]}`}>{OWN_STATUS[o.status].label}</span>
                      </div>
                      {o.notes && <p className={s.muted} style={{ fontSize: '.84rem', whiteSpace: 'pre-line' }}>{o.notes}</p>}
                      <details className={s.box}><summary>Edit</summary><OwnForm cat={cat} o={o} />
                        <form action={deleteOwnSupplier} style={{ marginTop: 10 }}><input type="hidden" name="id" value={o.id} /><ConfirmSubmit className={`${s.ghost} ${s.sm}`} confirm="Remove from tracker">Remove</ConfirmSubmit></form>
                      </details>
                    </div>
                  ))}
                </div>
              )}
              <div className={s.btnRow}>
                {isCat && (onAsteria > 0
                  ? <Link href={`/platform/couple/explore?cat=${encodeURIComponent(cat)}`} className={`${s.btn} ${s.ghost} ${s.sm}`}>Find {cat.toLowerCase()} on Asteria ({onAsteria})</Link>
                  : <Link href={`/platform/couple/explore?cat=${encodeURIComponent(cat)}`} className={`${s.tag} ${s.t_new}`} style={{ textDecoration: 'none' }}>On Asteria soon</Link>)}
              </div>
              <details className={s.box}><summary>+ Add a {ONE[cat] ?? 'supplier'} you’ve found</summary><OwnForm cat={cat} /></details>
            </div>
          );
        })}
        {!own.some((o) => o.category === 'Other') && (
          <details className={s.card}><summary className={s.h3} style={{ cursor: 'pointer' }}>+ Add something else (cake stand hire, celebrant, favours…)</summary><OwnForm cat="Other" /></details>
        )}
      </div>
    </Shell>
  );
}

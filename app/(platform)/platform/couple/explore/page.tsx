import Link from 'next/link';
import Icon from '@/components/Icon';
import { requireUser } from '@/platform/auth';
import { weddingFor } from '@/platform/data';
import { searchSuppliers, savedIds, spotlightCards } from '@/platform/couple';
import { SupplierCards } from '@/platform/Cards';
import { Flash, Head, Shell, s } from '@/platform/ui';
import { db } from '@/platform/db';
import { toggleInterest } from '@/platform/actions/tools';
import { categoryCounts } from '@/platform/tools';
import { marketOpen } from '@/platform/market';
import { CATEGORIES, CAT_ICON, REGIONS, STYLES, fmtDate } from '@/platform/util';

export const metadata = { title: 'Explore suppliers' };
type P = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function Page({ searchParams }: P) {
  const sp = await searchParams;
  const u = await requireUser('couple');
  const w = await weddingFor(u.id);
  const v = (k: string) => (typeof sp[k] === 'string' ? (sp[k] as string) : '');
  const touched = 'cat' in sp || 'region' in sp || 'q' in sp;
  const f = {
    cat: v('cat'), q: v('q'), region: touched ? v('region') : w?.region || '', style: v('style'),
    max: parseInt(v('max'), 10) || 0, guests: w?.guests ?? 100, fits: v('fits') === '1', date: w?.date ?? '', free: v('free') === '1',
  };
  const sql = await db();
  const [cards, saved, spot, counts, wants] = await Promise.all([searchSuppliers(f), savedIds(u.id), spotlightCards(f.region, f.cat), categoryCounts(),
    sql<{ category: string }[]>`select category from category_interest where user_id = ${u.id}`]);
  const want = new Set(wants.map((x) => x.category));
  const anyLive = Object.values(counts).some((n) => n > 0);
  const soon = (c: string) => !(counts[c] > 0);
  const Notify = ({ c }: { c: string }) => (
    <form action={toggleInterest}><input type="hidden" name="cat" value={c} /><button className={`${s.btn} ${want.has(c) ? s.ghost : ''} ${s.sm}`}>{want.has(c) ? '✓ We’ll tell you' : 'Tell me when they’re here'}</button></form>
  );
  const link = (patch: Record<string, string>) => '?' + new URLSearchParams({ cat: f.cat, region: f.region, q: f.q, style: f.style, max: f.max ? String(f.max) : '', fits: f.fits ? '1' : '', free: f.free ? '1' : '', ...patch }).toString();
  const back = '/platform/couple/explore' + link({});

  if (!(await marketOpen())) {
    // marketplace not open yet: a "coming soon" page couples can register interest on
    return (
      <Shell user={u} active="explore">
        <Head title="Find suppliers" kicker="Coming soon" />
        <Flash sp={sp} />
        <div className={s.cardDark} style={{ gap: 10 }}>
          <span className={s.muted} style={{ fontSize: '.72rem', letterSpacing: '.14em', textTransform: 'uppercase' }}>Coming soon</span>
          <b style={{ fontSize: '1.4rem', fontFamily: 'var(--f-display)', fontWeight: 500 }}>We’re bringing the best wedding suppliers to Asteria</b>
          <span className={s.muted}>Soon you’ll be able to search, compare and book venues, photographers and more — all in one place. Tap “Tell me” on the ones you need and we’ll message you the moment they arrive. Already found someone? Add them to your <Link href="/platform/couple/suppliers" style={{ color: 'inherit' }}>supplier tracker</Link>.</span>
        </div>
        <div className={s.grid3}>
          {CATEGORIES.map((c) => (
            <div key={c} className={s.card}>
              <b className={s.h3} style={{ display: 'flex', gap: 10, alignItems: 'center' }}><Icon name={CAT_ICON[c]} />{c}</b>
              <span className={`${s.tag} ${s.t_new}`} style={{ justifySelf: 'start' }}>Coming soon</span>
              <Notify c={c} />
            </div>
          ))}
        </div>
      </Shell>
    );
  }

  return (
    <Shell user={u} active="explore">
      <Head title="Explore suppliers" kicker={w?.date ? `For ${fmtDate(w.date)} · ${w.guests} guests` : 'Add your date in Wedding details to check availability'} />
      <Flash sp={sp} />
      <div className={s.chips}>
        <Link href={link({ cat: '' })} className={`${s.chip} ${!f.cat ? s.on : ''}`}>All</Link>
        {CATEGORIES.map((c) => <Link key={c} href={link({ cat: c })} className={`${s.chip} ${f.cat === c ? s.on : ''}`}><Icon name={CAT_ICON[c]} />{c}{soon(c) && <small style={{ fontSize: '.62rem', opacity: .7, marginLeft: 2 }}>· soon</small>}</Link>)}
      </div>
      <form className={`${s.card} ${s.form}`} method="get">
        <input type="hidden" name="cat" value={f.cat} />
        <div className={s.f2} style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))' }}>
          <div className={s.field}><label htmlFor="fq">Town or name</label><input id="fq" name="q" className={s.input} defaultValue={f.q} placeholder="e.g. Bath" /></div>
          <div className={s.field}><label htmlFor="fr">Region</label><select id="fr" name="region" className={s.input} defaultValue={f.region}><option value="">Anywhere in the UK</option>{REGIONS.map((r) => <option key={r}>{r}</option>)}</select></div>
          <div className={s.field}><label htmlFor="fs">Style</label><select id="fs" name="style" className={s.input} defaultValue={f.style}><option value="">Any style</option>{STYLES.map((r) => <option key={r}>{r}</option>)}</select></div>
          <div className={s.field}><label htmlFor="fm">Max price (£)</label><input id="fm" name="max" inputMode="numeric" className={s.input} defaultValue={f.max || ''} placeholder="Any" /></div>
        </div>
        <div className={s.btnRow}>
          <label className={s.check}><input type="checkbox" name="fits" value="1" defaultChecked={f.fits} />Fits my {f.guests} guests</label>
          {w?.date && <label className={s.check}><input type="checkbox" name="free" value="1" defaultChecked={f.free} />Free on {fmtDate(w.date, { day: 'numeric', month: 'short' })}</label>}
          <span style={{ flex: 1 }} />
          <Link href="?cat=&region=" className={`${s.btn} ${s.ghost} ${s.sm}`}>Clear</Link>
          <button className={`${s.btn} ${s.sm}`}>Search</button>
        </div>
      </form>
      {spot.length > 0 && (
        <section className={s.stack} style={{ gap: 10 }} aria-label="Spotlight">
          <div className={s.row}><b className={s.h3}>Spotlight</b><span className={s.muted}>Promoted suppliers{f.region ? ` for ${f.region}` : ''}</span></div>
          <SupplierCards cards={spot} saved={saved} back={back} guests={f.guests} />
        </section>
      )}
      {f.cat && soon(f.cat) ? (
        <div className={s.cardDark} style={{ gap: 12 }}>
          <span className={s.muted} style={{ fontSize: '.72rem', letterSpacing: '.14em', textTransform: 'uppercase' }}>Coming soon</span>
          <b style={{ fontSize: '1.4rem', fontFamily: 'var(--f-display)', fontWeight: 500 }}>{f.cat} are joining Asteria now</b>
          <span className={s.muted}>We’re signing up the best {f.cat.toLowerCase()} {w?.region ? `in ${w.region}` : 'near you'}. Get a message the moment they arrive — and if you’ve already found one elsewhere, keep track of them in your supplier tracker.</span>
          <div className={s.btnRow}><Notify c={f.cat} /><Link href="/platform/couple/suppliers" className={`${s.btn} ${s.sm}`} style={{ background: 'transparent', borderColor: 'rgba(244,239,232,.4)', color: '#f4efe8' }}>Open supplier tracker</Link></div>
        </div>
      ) : !anyLive && !f.cat ? (
        <div className={s.stack} style={{ gap: 12 }}>
          <div className={s.cardDark} style={{ gap: 10 }}>
            <span className={s.muted} style={{ fontSize: '.72rem', letterSpacing: '.14em', textTransform: 'uppercase' }}>Coming soon</span>
            <b style={{ fontSize: '1.4rem', fontFamily: 'var(--f-display)', fontWeight: 500 }}>Suppliers are joining Asteria right now</b>
            <span className={s.muted}>Venues, photographers, caterers and more are being added. Tap “Tell me” on the ones you need and we’ll message you as soon as they arrive. In the meantime, your budget planner, checklist, guest list and day timeline are ready to use.</span>
          </div>
          <div className={s.grid3}>
            {CATEGORIES.map((c) => (
              <div key={c} className={s.card}>
                <b className={s.h3} style={{ display: 'flex', gap: 10, alignItems: 'center' }}><Icon name={CAT_ICON[c]} />{c}</b>
                <span className={`${s.tag} ${s.t_new}`} style={{ justifySelf: 'start' }}>Coming soon</span>
                <Notify c={c} />
              </div>
            ))}
          </div>
        </div>
      ) : (
        <>
          <p className={s.muted}>{cards.length} {cards.length === 1 ? 'supplier' : 'suppliers'}{f.region ? ` in ${f.region}` : ''} · Featured listings first</p>
          {cards.length ? <SupplierCards cards={cards} saved={saved} back={back} guests={f.guests} /> : <div className={`${s.card} ${s.empty}`}>No suppliers match yet — try widening your search. New suppliers are joining all the time.</div>}
        </>
      )}
    </Shell>
  );
}

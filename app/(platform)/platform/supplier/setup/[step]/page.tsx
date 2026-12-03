import Link from 'next/link';
import { redirect } from 'next/navigation';
import Icon from '@/components/Icon';
import Logo from '@/components/Logo';
import { requireUser } from '@/platform/auth';
import { extrasOf, packagesOf, photosOf, supplierFor } from '@/platform/data';
import { saveSetup, submitSetup } from '@/platform/actions/setup';
import { addPhoto, removePhoto, makeCover, deletePackage, saveExtra, deleteExtra, uploadBrochure, removeBrochure } from '@/platform/actions/supplier';
import { ConfirmSubmit, FileUpload, PhotoUpload, Submit, TownInput } from '@/platform/client';
import { PackageForm } from '@/platform/PackageForm';
import { STEPS, isStep, setupOf, type StepKey } from '@/platform/setup';
import { TOWNS } from '@/platform/towns';
import { Flash, s } from '@/platform/ui';
import { CATEGORIES, CAT_ICON, REGIONS, STYLES, gbp } from '@/platform/util';
import w from '@/platform/setup.module.css';

export const metadata = { title: 'Set up your listing' };
type P = { params: Promise<{ step: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

const TIPS: Record<StepKey, string> = {
  business: 'Pick the category couples would search for you under. Your town and region decide which couples see you first.',
  about: 'Write it like you’d talk to a couple at a wedding fair. Two or three short paragraphs is perfect.',
  photos: 'Bright, real photos of your work sell best. Listings with 6 or more photos get far more enquiries — the first one is your cover.',
  packages: 'Most suppliers offer 2–3 packages, from a simple option to the full works. Couples see the lowest price as “From £…”.',
  extras: 'Optional — add-ons couples can tick when they enquire (e.g. extra hour, late-night food) and a PDF brochure they can download.',
  contact: 'Your phone number is only shown to a couple after they book you, so they can reach you on the day.',
  review: 'Asteria checks every new listing before couples can see it — usually within a day or two. You can keep editing after you submit.',
};

export default async function Page({ params, searchParams }: P) {
  const { step } = await params;
  const sp = await searchParams;
  if (!isStep(step)) redirect('/platform/supplier/setup');
  const u = await requireUser('supplier');
  const sup = await supplierFor(u.id);
  if (!sup) redirect('/platform/login');
  const [st, photos, pkgs, extras] = await Promise.all([setupOf(sup), photosOf(sup.id), packagesOf(sup.id, true), extrasOf(sup.id)]);
  const i = STEPS.findIndex((x) => x.key === step);
  const cur = STEPS[i];
  const prev = i > 0 ? STEPS[i - 1].key : null;
  const next = i < STEPS.length - 1 ? STEPS[i + 1].key : null;
  const here = `/platform/supplier/setup/${step}`;
  const formStep = step === 'business' || step === 'about' || step === 'contact';
  const from = pkgs.length ? Math.min(...pkgs.map((p) => p.price)) : 0;

  const footer = formStep ? (
    <div className={w.foot}>
      {prev && <Link href={`/platform/supplier/setup/${prev}`} className={`${s.btn} ${s.ghost}`}>Back</Link>}
      <button name="go" value="later" formNoValidate className={w.later}>Save &amp; finish later</button>
      <span className={w.sp} />
      <Submit pending="Saving…">Save &amp; continue</Submit>
    </div>
  ) : (
    <div className={w.foot}>
      {prev && <Link href={`/platform/supplier/setup/${prev}`} className={`${s.btn} ${s.ghost}`}>Back</Link>}
      {step !== 'review' && <Link href={`/platform/supplier?m=${encodeURIComponent(`Saved — your listing is ${st.pct}% ready. Pick up where you left off any time.`)}`} className={w.later}>Finish later</Link>}
      <span className={w.sp} />
      {next && <Link href={`/platform/supplier/setup/${next}`} className={s.btn}>{step === 'extras' && !st.done.extras ? 'Skip for now' : 'Continue'} <Icon name="arrow" /></Link>}
    </div>
  );

  return (
    <div className={w.wrap}>
      <header className={w.top}>
        <div className={w.topIn}>
          <div className={w.topRow}>
            <Link href="/platform/supplier" aria-label="Your dashboard"><Logo height={22} /></Link>
            <span className={w.sp} />
            <span className={w.pct}><b>{st.pct}%</b> ready</span>
            <Link href="/platform/supplier" className={w.later}>Dashboard</Link>
          </div>
          <div className={s.bar} aria-label={`Listing ${st.pct}% ready`}><span style={{ width: `${Math.max(3, st.pct)}%` }} /></div>
        </div>
      </header>
      <div className={w.body}>
        <nav className={w.steps} aria-label="Set-up steps">
          {STEPS.map((x, n) => (
            <Link key={x.key} href={`/platform/supplier/setup/${x.key}`} className={`${w.step} ${x.key === step ? w.on : ''} ${st.done[x.key] ? w.done : ''}`} aria-current={x.key === step ? 'step' : undefined}>
              <i>{st.done[x.key] && x.key !== step ? <Icon name="check" /> : n + 2}</i>
              <span>{x.title}<small>{x.blurb}</small></span>
            </Link>
          ))}
        </nav>
        <div className={w.main}>
          <Flash sp={sp} />
          <div className={w.card}>
            <div style={{ display: 'grid', gap: 6 }}>
              <span className={w.kick}>Step {i + 2} of {STEPS.length + 1}</span>
              <h1 className={w.h1}>{cur.title}</h1>
              <p className={w.lead}>{cur.blurb}.</p>
            </div>
            <div className={w.tip}><Icon name="sparkle" /><span>{TIPS[step]}</span></div>

            {step === 'business' && (
              <form action={saveSetup} className={s.form}>
                <input type="hidden" name="step" value="business" />
                <div className={s.field}><label htmlFor="b-n">Business name</label><input id="b-n" name="name" className={s.input} defaultValue={sup.name} required /></div>
                <fieldset style={{ border: 0, padding: 0, margin: 0, display: 'grid', gap: 8 }}>
                  <legend className={s.h3} style={{ fontSize: '.9rem', marginBottom: 8 }}>What do you do?</legend>
                  <div className={w.tiles}>
                    {CATEGORIES.map((c) => (
                      <label key={c} className={w.tile}><input type="radio" name="category" value={c} defaultChecked={sup.category === c} required /><span><Icon name={CAT_ICON[c]} />{c}</span></label>
                    ))}
                  </div>
                </fieldset>
                <div className={s.f2}>
                  <div className={s.field}><label htmlFor="b-t">Town</label><TownInput id="b-t" name="town" defaultValue={sup.town} towns={TOWNS} regionId="b-r" /></div>
                  <div className={s.field}><label htmlFor="b-r">Region</label><select id="b-r" name="region" className={s.input} defaultValue={sup.region} required><option value="">Choose…</option>{REGIONS.map((r) => <option key={r}>{r}</option>)}</select></div>
                </div>
                {footer}
              </form>
            )}

            {step === 'about' && (
              <form action={saveSetup} className={s.form}>
                <input type="hidden" name="step" value="about" />
                <input type="hidden" name="full" value="1" />
                <div className={s.notice} style={{ fontSize: '.86rem' }}><b>What to write</b><ul style={{ margin: '6px 0 0', paddingLeft: 18, display: 'grid', gap: 2 }}><li>Who you are and how long you’ve been doing it</li><li>What you offer and what’s included</li><li>What makes you different — your style, setting or speciality</li><li>The areas you cover</li></ul></div>
                <div className={s.field}><label htmlFor="a-a">About your business</label><textarea id="a-a" name="about" className={s.input} style={{ minHeight: 200 }} defaultValue={sup.about} placeholder={'e.g. We’re a family-run barn venue in the Cotswolds, with space for 150 guests.\n\nYou get the whole place to yourselves from 10am, with our own team looking after you all day…'} /></div>
                <div className={s.f2}>
                  <div className={s.field}><label htmlFor="a-s">Style <small>(optional)</small></label><select id="a-s" name="style" className={s.input} defaultValue={sup.style}><option value="">—</option>{STYLES.map((c) => <option key={c}>{c}</option>)}</select></div>
                  <div className={s.field}><label htmlFor="a-c">Max guests <small>(venues & caterers)</small></label><input id="a-c" name="capacity" inputMode="numeric" className={s.input} defaultValue={sup.capacity ?? ''} /></div>
                </div>
                <label className={s.check}><input type="checkbox" name="travels" defaultChecked={sup.travels} /><span>We travel UK-wide (show us to couples in every region)</span></label>
                {footer}
              </form>
            )}

            {step === 'photos' && (
              <>
                <div className={s.row}><b>{photos.length} photo{photos.length === 1 ? '' : 's'}</b><span className={s.muted}>{photos.length >= 6 ? 'Great — that’s plenty' : photos.length >= 3 ? 'Good start — 6+ is best' : 'Add at least 3'}</span></div>
                {photos.length > 0 && (
                  <div className={s.photoGrid}>
                    {photos.map((p, n) => (
                      <div key={p.id} className={s.photo}>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={p.url} alt="" />
                        <div className={s.pActs}>
                          {n === 0 ? <span className={`${s.pBtn} ${s.cover}`}>Cover</span> : <form action={makeCover}><input type="hidden" name="id" value={p.id} /><input type="hidden" name="to" value={here} /><button className={s.pBtn}>Make cover</button></form>}
                          <form action={removePhoto}><input type="hidden" name="id" value={p.id} /><input type="hidden" name="to" value={here} /><button className={s.pBtn} aria-label="Remove photo">✕</button></form>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
                <PhotoUpload action={addPhoto} label={photos.length ? 'Add more photos' : 'Choose photos'} />
                {footer}
              </>
            )}

            {step === 'packages' && (
              <>
                {pkgs.map((p) => (
                  <div key={p.id} className={s.pkg}>
                    <div className={s.row}><b>{p.name}</b><span>{gbp(p.price)}{p.per_guest ? ' pp' : ''}</span></div>
                    <span className={s.muted}>{p.summary}{p.summary ? ' · ' : ''}{p.deposit}% deposit{p.max_guests ? ` · up to ${p.max_guests}` : ''}</span>
                    <details className={s.box}><summary>Edit</summary><PackageForm p={p} to={here} />
                      <form action={deletePackage} style={{ marginTop: 10 }}><input type="hidden" name="id" value={p.id} /><input type="hidden" name="to" value={here} /><ConfirmSubmit className={`${s.ghost} ${s.sm}`} confirm="Remove this package">Remove package</ConfirmSubmit></form>
                    </details>
                  </div>
                ))}
                <details className={s.box} open={!pkgs.length}><summary>{pkgs.length ? '+ Add another package' : '+ Add your first package'}</summary><PackageForm to={here} /></details>
                {footer}
              </>
            )}

            {step === 'extras' && (
              <>
                <b className={s.h3}>Extras</b>
                <div className={s.list}>
                  {extras.map((x) => (
                    <div key={x.id} className={s.li}><span><b>{x.name}</b><small>{gbp(x.price)}{x.per_guest ? ' per guest' : ''}</small></span>
                      <form action={deleteExtra}><input type="hidden" name="id" value={x.id} /><input type="hidden" name="to" value={here} /><button className={`${s.btn} ${s.ghost} ${s.sm}`}>Remove</button></form></div>
                  ))}
                </div>
                <form action={saveExtra} className={s.btnRow}>
                  <input type="hidden" name="to" value={here} />
                  <input name="name" className={s.input} placeholder="e.g. Extra hour of coverage" aria-label="New extra" style={{ flex: '2 1 180px' }} required />
                  <input name="price" inputMode="numeric" className={s.input} placeholder="£" aria-label="Price" style={{ flex: '1 1 80px' }} />
                  <label className={s.check}><input type="checkbox" name="per_guest" />per guest</label>
                  <Submit className={s.sm}>Add extra</Submit>
                </form>
                <b className={s.h3}>Brochure</b>
                {sup.brochure_url ? (
                  <div className={s.row}><a href={sup.brochure_url} target="_blank" rel="noreferrer" className={s.muted}>{sup.brochure_name || 'Brochure.pdf'}</a>
                    <form action={removeBrochure}><input type="hidden" name="to" value={here} /><button className={`${s.btn} ${s.ghost} ${s.sm}`}>Remove</button></form></div>
                ) : <p className={s.muted}>A PDF up to 4 MB.</p>}
                <FileUpload action={uploadBrochure} accept="application/pdf" label={sup.brochure_url ? 'Replace brochure' : 'Upload brochure'} />
                {footer}
              </>
            )}

            {step === 'contact' && (
              <form action={saveSetup} className={s.form}>
                <input type="hidden" name="step" value="contact" />
                <div className={s.f2}>
                  <div className={s.field}><label htmlFor="c-p">Phone</label><input id="c-p" name="phone" type="tel" className={s.input} defaultValue={sup.phone} autoComplete="tel" /></div>
                  <div className={s.field}><label htmlFor="c-w">Website or Instagram <small>(optional)</small></label><input id="c-w" name="website" className={s.input} defaultValue={sup.website} placeholder="e.g. instagram.com/yourbusiness" /></div>
                </div>
                {footer}
              </form>
            )}

            {step === 'review' && (
              <div className={w.two}>
                <div style={{ display: 'grid', gap: 16 }}>
                  <ul className={w.checks}>
                    {([
                      ['Business, category and location', st.done.business, 'business'],
                      ['About your business', st.done.about, 'about'],
                      [`Photos (${st.photos})`, st.photos >= 1, 'photos'],
                      [`Packages (${st.packages})`, st.done.packages, 'packages'],
                      ['Extras or brochure (optional)', st.done.extras, 'extras'],
                      ['Contact details', st.done.contact, 'contact'],
                    ] as [string, boolean, StepKey][]).map(([l, ok, k]) => (
                      <li key={k} className={ok ? w.ok : ''}><i>{ok ? <Icon name="check" /> : '·'}</i><span>{l}</span><Link href={`/platform/supplier/setup/${k}`}>{ok ? 'Edit' : 'Add'}</Link></li>
                    ))}
                  </ul>
                  {st.submitted ? (
                    <div className={s.notice}>{sup.status === 'approved' ? 'Your listing is live — couples can find and book you.' : 'Submitted — Asteria is checking your listing. We’ll let you know as soon as it’s approved. You can keep editing in the meantime.'}</div>
                  ) : st.missing.length ? (
                    <div className={s.notice}>Before you submit, please {st.missing.join(', ')}.</div>
                  ) : null}
                  {!st.done.about && (
                    <form action={saveSetup} className={s.form}>
                      <input type="hidden" name="step" value="about" />
                      <div className={s.field}>
                        <label htmlFor="r-a">Add a short description <small>(optional, but couples love it)</small></label>
                        <textarea id="r-a" name="about" className={s.input} style={{ minHeight: 110 }} defaultValue={sup.about} placeholder="e.g. Family-run barn venue near Bath with space for 150 guests. You get the whole place to yourselves from 10am, with our team looking after you all day." />
                      </div>
                      <Submit className={`${s.ghost} ${s.sm}`} pending="Saving…">Save description</Submit>
                    </form>
                  )}
                  <div className={w.foot}>
                    <Link href="/platform/supplier/setup/contact" className={`${s.btn} ${s.ghost}`}>Back</Link>
                    <span className={w.sp} />
                    {st.submitted
                      ? <Link href="/platform/supplier/tour" className={s.btn}>Take the tour <Icon name="arrow" /></Link>
                      : <form action={submitSetup}><Submit pending="Submitting…">Submit for approval</Submit></form>}
                  </div>
                </div>
                <div className={s.card} style={{ padding: 0, overflow: 'hidden', border: '1px solid var(--line)' }}>
                  <div className={s.sImg}>{photos[0] ? (/* eslint-disable-next-line @next/next/no-img-element */ <img src={photos[0].url} alt="" />) : <span className={s.noImg}><Icon name="camera" size={32} /></span>}</div>
                  <div className={s.sInfo}>
                    <span className={s.muted} style={{ fontSize: '.7rem', letterSpacing: '.1em', textTransform: 'uppercase' }}>{sup.category || 'Category'}</span>
                    <b>{sup.name}</b>
                    <span className={s.muted}>{[sup.town, sup.region].filter(Boolean).join(', ') || 'Location'}{sup.capacity ? ` · up to ${sup.capacity}` : ''}</span>
                    {pkgs.length > 0 && <span>From {gbp(from)}{pkgs.find((p) => p.price === from)?.per_guest ? ' / guest' : ''}</span>}
                  </div>
                  <p className={s.muted} style={{ padding: '0 14px 14px', fontSize: '.8rem' }}>How couples will see you in search.</p>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

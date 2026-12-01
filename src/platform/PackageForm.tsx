import { savePackage } from './actions/supplier';
import { Submit } from './client';
import s from './p.module.css';
import type { Pkg } from './util';

/** Add or edit a package — used on My listing and in the set-up steps. */
export function PackageForm({ p, to }: { p?: Pkg; to?: string }) {
  const id = p?.id ?? 'new';
  return (
    <form action={savePackage} className={s.form}>
      {p && <input type="hidden" name="id" value={p.id} />}
      {to && <input type="hidden" name="to" value={to} />}
      <div className={s.f2}>
        <div className={s.field}><label htmlFor={`pn-${id}`}>Package name</label><input id={`pn-${id}`} name="name" className={s.input} defaultValue={p?.name} required placeholder="e.g. Full Day Exclusive" /></div>
        <div className={s.field}><label htmlFor={`ps-${id}`}>Short description</label><input id={`ps-${id}`} name="summary" className={s.input} defaultValue={p?.summary} placeholder="e.g. Exclusive use 10am – midnight" /></div>
      </div>
      <div className={`${s.f2} ${s.f3}`}>
        <div className={s.field}><label htmlFor={`pp-${id}`}>Price (£)</label><input id={`pp-${id}`} name="price" inputMode="numeric" className={s.input} defaultValue={p?.price} required /></div>
        <div className={s.field}><label htmlFor={`pd-${id}`}>Deposit %</label><input id={`pd-${id}`} name="deposit" inputMode="numeric" className={s.input} defaultValue={p?.deposit ?? 25} /></div>
        <div className={s.field}><label htmlFor={`pg-${id}`}>Max guests <small>(optional)</small></label><input id={`pg-${id}`} name="max_guests" inputMode="numeric" className={s.input} defaultValue={p?.max_guests ?? ''} /></div>
      </div>
      <label className={s.check}><input type="checkbox" name="per_guest" defaultChecked={p?.per_guest} /><span>Price is per guest</span></label>
      <div className={s.field}><label htmlFor={`ph-${id}`}>Hours / coverage <small>(optional)</small></label><input id={`ph-${id}`} name="hours" className={s.input} defaultValue={p?.hours} placeholder="e.g. 14 hours" /></div>
      <div className={s.field}><label htmlFor={`pi-${id}`}>What’s included <small>(one per line)</small></label><textarea id={`pi-${id}`} name="includes" className={s.input} defaultValue={p?.includes.join('\n')} placeholder={'Ceremony room\nTables, chairs & linen\nWedding coordinator'} /></div>
      <Submit className={s.sm}>{p ? 'Save package' : 'Add package'}</Submit>
    </form>
  );
}

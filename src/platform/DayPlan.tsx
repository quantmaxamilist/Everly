'use client';
import { useState } from 'react';
import s from './p.module.css';

type Row = { time: string; what: string; who: string };
type Tpl = { key: string; name: string; blurb: string; rows: Row[] };

/** Wedding-day running order: start from a template, edit every line, add or remove, save. */
export function DayPlan({ initial, templates, action }: { initial: Row[]; templates: Tpl[]; action: (fd: FormData) => void | Promise<void> }) {
  const [rows, setRows] = useState<Row[]>(initial);
  const set = (i: number, k: keyof Row, v: string) => setRows(rows.map((r, n) => (n === i ? { ...r, [k]: v } : r)));
  const sorted = () => setRows([...rows].sort((a, b) => (a.time || '99').localeCompare(b.time || '99')));
  return (
    <div className={s.stack} style={{ gap: 16 }}>
      <div className={s.card}>
        <b className={s.h3}>Start from a template</b>
        <div className={s.grid2} style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))' }}>
          {templates.map((t) => (
            <button key={t.key} type="button" className={s.notice} style={{ textAlign: 'left', cursor: 'pointer', display: 'grid', gap: 4, border: '1px solid var(--line)', font: 'inherit' }}
              onClick={() => { if (!rows.length || window.confirm(`Replace your timeline with “${t.name}”?`)) setRows(t.rows); }}>
              <b style={{ color: 'var(--olive-ink)' }}>{t.name}</b><span className={s.muted} style={{ fontSize: '.8rem' }}>{t.blurb} · {t.rows.length} moments</span>
            </button>
          ))}
        </div>
      </div>
      <form action={action} className={`${s.card} ${s.form}`}>
        <input type="hidden" name="rows" value={JSON.stringify(rows)} />
        <div className={s.row}><b className={s.h3}>Your running order</b><span className={s.muted}>{rows.length} moments</span></div>
        <div className={s.stack} style={{ gap: 8 }}>
          {rows.map((r, i) => (
            <div key={i} className={s.btnRow} style={{ flexWrap: 'nowrap', alignItems: 'stretch' }}>
              <input type="time" aria-label="Time" className={s.input} style={{ width: 132, flex: '0 0 auto', paddingRight: 6 }} value={r.time} onChange={(e) => set(i, 'time', e.target.value)} onBlur={sorted} />
              <div style={{ display: 'grid', gap: 6, flex: 1, minWidth: 0 }}>
                <input aria-label="What happens" className={s.input} value={r.what} placeholder="What happens" onChange={(e) => set(i, 'what', e.target.value)} />
                <input aria-label="Who's involved" className={s.input} style={{ minHeight: 36, fontSize: '.84rem' }} value={r.who} placeholder="Who’s involved (optional)" onChange={(e) => set(i, 'who', e.target.value)} />
              </div>
              <button type="button" className={`${s.btn} ${s.ghost} ${s.sm}`} aria-label="Remove" onClick={() => setRows(rows.filter((_, n) => n !== i))}>✕</button>
            </div>
          ))}
          {!rows.length && <p className={s.empty}>Pick a template above, or add your first moment.</p>}
        </div>
        <div className={s.btnRow}>
          <button type="button" className={`${s.btn} ${s.ghost} ${s.sm}`} onClick={() => setRows([...rows, { time: '', what: '', who: '' }])}>+ Add a moment</button>
          <span style={{ flex: 1 }} />
          <button type="button" className={`${s.btn} ${s.ghost} ${s.sm}`} onClick={() => window.print()}>Print</button>
          <button className={`${s.btn} ${s.sm}`}>Save timeline</button>
        </div>
      </form>
    </div>
  );
}

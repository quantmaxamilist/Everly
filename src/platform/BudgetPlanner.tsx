'use client';
import { useState } from 'react';
import s from './p.module.css';

export type BudgetLine = { name: string; planned: number; spent: number };

const money = (n: number) => (n < 0 ? '−£' : '£') + Math.abs(Math.round(n)).toLocaleString('en-GB');
const toNum = (v: string) => parseInt(v.replace(/[^\d]/g, ''), 10) || 0;

/**
 * Budget calculator: total + guests, then a line per thing they're paying for —
 * what they plan to spend and what they've spent so far (typed in by the couple). Lines can be added and removed.
 */
export function BudgetPlanner({ budget, guests, lines: initial, typical, action }: {
  budget: number; guests: number; lines: BudgetLine[]; typical: [string, number][]; action: (fd: FormData) => void | Promise<void>;
}) {
  const [total, setTotal] = useState(budget);
  const [ppl, setPpl] = useState(guests);
  const [lines, setLines] = useState<BudgetLine[]>(initial);
  const set = (i: number, patch: Partial<BudgetLine>) => setLines(lines.map((l, n) => (n === i ? { ...l, ...patch } : l)));
  const planned = lines.reduce((t, l) => t + l.planned, 0);
  const spent = lines.reduce((t, l) => t + l.spent, 0);
  const unplanned = total - planned;
  const typicalSplit = () => {
    const pct = Object.fromEntries(typical);
    setLines(lines.map((l) => (l.name in pct ? { ...l, planned: Math.round((total * pct[l.name]) / 100 / 10) * 10 } : l)));
  };
  return (
    <form action={action} className={s.form}>
      <input type="hidden" name="lines" value={JSON.stringify(lines)} />
      <div className={s.f2}>
        <div className={s.field}><label htmlFor="bp-t">Total budget (£)</label><input id="bp-t" name="budget" inputMode="numeric" className={s.input} value={total || ''} onChange={(e) => setTotal(toNum(e.target.value))} /></div>
        <div className={s.field}><label htmlFor="bp-g">Guests</label><input id="bp-g" name="guests" inputMode="numeric" className={s.input} value={ppl || ''} onChange={(e) => setPpl(toNum(e.target.value))} /></div>
      </div>
      <div className={s.grid4}>
        <div className={s.kpi}><span>Spent so far</span><b>{money(spent)}</b><span>of {money(total)} budget</span></div>
        <div className={s.kpi}><span>Left to spend</span><b className={total - spent < 0 ? s.over : ''}>{money(total - spent)}</b><span>{total - spent < 0 ? 'over budget' : 'remaining'}</span></div>
        <div className={s.kpi}><span>Planned</span><b>{money(planned)}</b><span className={unplanned < 0 ? s.over : ''}>{unplanned === 0 ? 'every pound planned ✓' : unplanned > 0 ? `${money(unplanned)} not planned yet` : `${money(-unplanned)} over your total`}</span></div>
        <div className={s.kpi}><span>Per guest</span><b>{ppl ? money(total / ppl) : '—'}</b><span>{ppl ? `${ppl} guests` : 'add guest numbers'}</span></div>
      </div>
      <div className={s.bar} aria-label="Spent so far"><span style={{ width: `${Math.min(100, (spent / Math.max(1, total)) * 100)}%`, background: spent > total ? '#a8412a' : undefined }} /></div>
      <div className={s.tableWrap}>
        <table className={s.table}>
          <thead><tr><th>What you’re paying for</th><th style={{ width: 120 }}>Planned (£)</th><th style={{ width: 120 }}>Spent so far (£)</th><th>Left</th><th aria-label="Remove" /></tr></thead>
          <tbody>
            {lines.map((l, i) => {
              const left = l.planned - l.spent;
              return (
                <tr key={i}>
                  <td><input aria-label="Item" className={s.input} style={{ minHeight: 36, padding: '4px 10px', minWidth: 140 }} value={l.name} placeholder="e.g. Wedding favours" onChange={(e) => set(i, { name: e.target.value })} /></td>
                  <td><input aria-label={`${l.name || 'Item'} planned`} inputMode="numeric" className={s.input} style={{ minHeight: 36, padding: '4px 10px' }} value={l.planned || ''} placeholder="0" onChange={(e) => set(i, { planned: toNum(e.target.value) })} /></td>
                  <td><input aria-label={`${l.name || 'Item'} spent so far`} inputMode="numeric" className={s.input} style={{ minHeight: 36, padding: '4px 10px' }} value={l.spent || ''} placeholder="0" onChange={(e) => set(i, { spent: toNum(e.target.value) })} /></td>
                  <td className={left < 0 ? s.over : s.muted} style={{ whiteSpace: 'nowrap' }}>{l.planned || l.spent ? (left < 0 ? `${money(-left)} over` : money(left)) : '—'}</td>
                  <td><button type="button" className={`${s.btn} ${s.ghost} ${s.sm}`} aria-label={`Remove ${l.name || 'line'}`} onClick={() => setLines(lines.filter((_, n) => n !== i))}>✕</button></td>
                </tr>
              );
            })}
            <tr><td><b>Total</b></td><td><b>{money(planned)}</b></td><td><b>{money(spent)}</b></td><td><b className={planned - spent < 0 ? s.over : ''}>{money(planned - spent)}</b></td><td /></tr>
          </tbody>
        </table>
      </div>
      <div className={s.btnRow}>
        <button type="button" className={`${s.btn} ${s.ghost} ${s.sm}`} onClick={() => setLines([...lines, { name: '', planned: 0, spent: 0 }])}>+ Add a line</button>
        <button type="button" className={`${s.btn} ${s.ghost} ${s.sm}`} onClick={typicalSplit}>Use a typical split</button>
        <span style={{ flex: 1 }} />
        <button className={`${s.btn} ${s.sm}`}>Save budget</button>
      </div>
      <p className={s.muted} style={{ fontSize: '.78rem' }}>Type what you’ve paid on each line as you go. The typical split is a rough UK guide for the planned column — change any line to suit you.</p>
    </form>
  );
}

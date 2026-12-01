'use client';
import { useMemo, useState } from 'react';
import s from './p.module.css';

type Line = { cat: string; amount: number; spent: number };

const money = (n: number) => '£' + Math.round(n).toLocaleString('en-GB');

/** Interactive budget calculator: split the total across categories, see cost per guest and what's booked so far. */
export function BudgetPlanner({ budget, guests, lines, typical, action }: {
  budget: number; guests: number; lines: Line[]; typical: [string, number][]; action: (fd: FormData) => void | Promise<void>;
}) {
  const [total, setTotal] = useState(budget);
  const [ppl, setPpl] = useState(guests);
  const [amt, setAmt] = useState<Record<string, number>>(() => Object.fromEntries(lines.map((l) => [l.cat, l.amount])));
  const allocated = useMemo(() => Object.values(amt).reduce((t, n) => t + (n || 0), 0), [amt]);
  const left = total - allocated;
  const reset = () => setAmt(Object.fromEntries(typical.map(([c, p]) => [c, Math.round((total * p) / 100 / 10) * 10])));
  return (
    <form action={action} className={s.form}>
      <input type="hidden" name="split" value={JSON.stringify(amt)} />
      <div className={s.f2}>
        <div className={s.field}><label htmlFor="bp-t">Total budget (£)</label><input id="bp-t" name="budget" inputMode="numeric" className={s.input} value={total || ''} onChange={(e) => setTotal(parseInt(e.target.value.replace(/\D/g, ''), 10) || 0)} /></div>
        <div className={s.field}><label htmlFor="bp-g">Guests</label><input id="bp-g" name="guests" inputMode="numeric" className={s.input} value={ppl || ''} onChange={(e) => setPpl(parseInt(e.target.value.replace(/\D/g, ''), 10) || 0)} /></div>
      </div>
      <div className={s.row}>
        <span className={s.muted}>{ppl ? `${money(total / ppl)} per guest` : 'Add your guest numbers'}</span>
        <b className={left < 0 ? s.over : ''}>{left === 0 ? 'Every pound planned ✓' : left > 0 ? `${money(left)} not yet planned` : `${money(-left)} over your total`}</b>
      </div>
      <div className={s.bar}><span style={{ width: `${Math.min(100, (allocated / Math.max(1, total)) * 100)}%`, background: left < 0 ? '#a8412a' : undefined }} /></div>
      <div className={s.tableWrap}>
        <table className={s.table}>
          <thead><tr><th>Category</th><th style={{ width: 130 }}>Planned (£)</th><th>%</th><th>Booked so far</th></tr></thead>
          <tbody>
            {lines.map((l) => {
              const a = amt[l.cat] || 0;
              const over = l.spent > a && a > 0;
              return (
                <tr key={l.cat}>
                  <td>{l.cat}</td>
                  <td><input aria-label={`${l.cat} budget`} inputMode="numeric" className={s.input} style={{ minHeight: 36, padding: '4px 10px' }} value={a || ''} placeholder="0"
                    onChange={(e) => setAmt({ ...amt, [l.cat]: parseInt(e.target.value.replace(/\D/g, ''), 10) || 0 })} /></td>
                  <td className={s.muted}>{total ? Math.round((a / total) * 100) : 0}%</td>
                  <td className={over ? s.over : s.muted}>{l.spent ? `${money(l.spent)}${over ? ` · ${money(l.spent - a)} over` : ''}` : '—'}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className={s.btnRow}>
        <button className={`${s.btn} ${s.sm}`}>Save budget plan</button>
        <button type="button" className={`${s.btn} ${s.ghost} ${s.sm}`} onClick={reset}>Use a typical split</button>
        <span className={s.muted} style={{ fontSize: '.78rem' }}>The typical split is a rough UK guide — change any line to suit you.</span>
      </div>
    </form>
  );
}

'use client';
import { useState } from 'react';
import s from './p.module.css';

const GROUPS = ['Immediate family', 'Grandparents, aunts & uncles', 'Cousins', 'Wedding party', 'Close friends', 'Work friends', 'Plus-ones & partners', 'Children'];

/** Rough guest-number planner: count each group, see the total, use it as the wedding's guest number. */
export function GuestPlanner({ current, action }: { current: number; action: (fd: FormData) => void | Promise<void> }) {
  const [n, setN] = useState<Record<string, number>>({});
  const total = Object.values(n).reduce((t, v) => t + (v || 0), 0);
  return (
    <form action={action} className={s.form}>
      <input type="hidden" name="guests" value={total} />
      <div className={s.stack} style={{ gap: 6 }}>
        {GROUPS.map((g) => (
          <label key={g} className={s.row} style={{ gap: 10 }}>
            <span style={{ fontSize: '.88rem' }}>{g}</span>
            <input inputMode="numeric" className={s.input} style={{ width: 80, minHeight: 36, padding: '4px 10px', textAlign: 'right' }} value={n[g] || ''} placeholder="0" aria-label={g}
              onChange={(e) => setN({ ...n, [g]: parseInt(e.target.value.replace(/\D/g, ''), 10) || 0 })} />
          </label>
        ))}
      </div>
      <div className={s.row}><b>{total} guests</b><span className={s.muted}>planning for {current} now</span></div>
      <button className={`${s.btn} ${s.sm}`} disabled={!total}>Use {total || 'this'} as our guest number</button>
    </form>
  );
}

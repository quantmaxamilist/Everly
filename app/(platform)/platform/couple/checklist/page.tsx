import Link from 'next/link';
import { db } from '@/platform/db';
import { requireUser } from '@/platform/auth';
import { bookingsForCouple, weddingFor } from '@/platform/data';
import { toggleTask } from '@/platform/actions/couple';
import { addOwnTask, toggleOwnTask } from '@/platform/actions/tools';
import { ownBooked, ownSuppliersOf, ownTasksOf, type OwnTask } from '@/platform/tools';
import { PrintButton, Submit } from '@/platform/client';
import { buildTasks, groupOf, type Task } from '@/platform/tasks';
import { Flash, Head, Shell, s } from '@/platform/ui';
import { addDaysISO, fmtDate, isBooked, todayISO } from '@/platform/util';

export const metadata = { title: 'Checklist' };
type P = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function Page({ searchParams }: P) {
  const sp = await searchParams;
  const u = await requireUser('couple');
  const w = (await weddingFor(u.id))!;
  const sql = await db();
  const [bookings, ticks, gs, own, mine] = await Promise.all([
    bookingsForCouple(u.id),
    sql<{ key: string }[]>`select key from tasks_done where wedding_id = ${w.id}`,
    sql<{ invited: boolean }[]>`select invited from guests where wedding_id = ${w.id}`,
    ownSuppliersOf(w.id), ownTasksOf(w.id),
  ]);
  const bookedCats = new Set([...bookings.filter((b) => isBooked(b.status)).map((b) => b.category), ...own.filter(ownBooked).map((o) => o.category)]);
  const tasks = buildTasks(w.date, bookedCats, new Set(ticks.map((t) => t.key)), { guests: gs.length, invitesSent: gs.some((g) => g.invited), hasBudget: w.budget > 0 });
  const v = sp.v === 'todo' ? 'todo' : 'all';
  type Row = Task & { own?: boolean; id?: string };
  const fallback = w.date ? addDaysISO(w.date, -30) : addDaysISO(todayISO(), 30);
  const rows: Row[] = [...tasks, ...mine.map((m: OwnTask): Row => ({ key: m.id, id: m.id, title: m.title, done: m.done, own: true, due: m.due ?? fallback }))].sort((a, b) => a.due.localeCompare(b.due));
  const list = v === 'todo' ? rows.filter((t) => !t.done) : rows;
  const groups = new Map<string, Row[]>();
  for (const t of list) { const g = groupOf(t.due, w.date); groups.set(g, [...(groups.get(g) ?? []), t]); }
  const total = tasks.length + mine.length;
  const done = tasks.filter((t) => t.done).length + mine.filter((m) => m.done).length;
  const today = todayISO();
  return (
    <Shell user={u} active="checklist">
      <Head title="Checklist & timeline" kicker={w.date ? `Built from your date, ${fmtDate(w.date)}, and what you’ve booked` : 'Add your wedding date to set the timeline'}><PrintButton /></Head>
      <Flash sp={sp} />
      <div className={s.card}>
        <div className={s.row}><b>{Math.round((done / total) * 100)}% complete</b><span className={s.muted}>{rows.filter((t) => !t.done && t.due < today).length} overdue</span></div>
        <div className={s.bar}><span style={{ width: `${(done / total) * 100}%` }} /></div>
        <p className={s.muted} style={{ fontSize: '.8rem' }}>Supplier tasks tick themselves off when you book — on Asteria or in your <Link href="/platform/couple/suppliers">supplier tracker</Link>.</p>
        <form action={addOwnTask} className={s.btnRow}>
          <input name="title" className={s.input} placeholder="Add your own task, e.g. Book a hen do" aria-label="New task" style={{ flex: '3 1 220px' }} required />
          <input name="due" type="date" className={s.input} aria-label="Due by" style={{ flex: '1 1 150px' }} />
          <Submit className={s.sm}>Add task</Submit>
        </form>
      </div>
      <div className={s.chips}><Link href="?v=all" className={`${s.chip} ${v === 'all' ? s.on : ''}`}>Full timeline</Link><Link href="?v=todo" className={`${s.chip} ${v === 'todo' ? s.on : ''}`}>Still to do</Link></div>
      {[...groups.entries()].map(([g, ts]) => (
        <div key={g} className={s.card}>
          <b className={s.h3}>{g}</b>
          <div className={s.list}>
            {ts.map((t) => (
              <div key={t.key} className={s.li}>
                <span><b style={t.done ? { textDecoration: 'line-through', color: 'var(--muted)' } : undefined}>{t.title}</b>
                  <small className={!t.done && t.due < today ? s.over : ''}>{t.note || (t.done ? 'Done' : `By ${fmtDate(t.due, { month: 'short', year: 'numeric' })}`)}{t.cat && !t.done ? <> · <Link href={`/platform/couple/explore?cat=${encodeURIComponent(t.cat)}`}>find {t.cat.toLowerCase()}</Link></> : null}</small></span>
                {t.own ? (
                  <span className={s.btnRow}>
                    <form action={toggleOwnTask}><input type="hidden" name="id" value={t.id ?? ''} /><input type="hidden" name="v" value={v} /><button className={`${s.btn} ${t.done ? s.ghost : ''} ${s.sm}`}>{t.done ? 'Undo' : 'Done'}</button></form>
                    <form action={toggleOwnTask}><input type="hidden" name="id" value={t.id ?? ''} /><input type="hidden" name="remove" value="1" /><input type="hidden" name="v" value={v} /><button className={`${s.btn} ${s.ghost} ${s.sm}`} aria-label={`Delete ${t.title}`}>✕</button></form>
                  </span>
                ) : t.auto ? <span className={`${s.tag} ${s.t_ok}`}>✓ Auto</span> : (
                  <form action={toggleTask}><input type="hidden" name="key" value={t.key} /><input type="hidden" name="v" value={v} /><button className={`${s.btn} ${t.done ? s.ghost : ''} ${s.sm}`}>{t.done ? 'Undo' : 'Done'}</button></form>
                )}
              </div>
            ))}
          </div>
        </div>
      ))}
    </Shell>
  );
}

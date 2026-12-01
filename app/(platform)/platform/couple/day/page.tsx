import { db } from '@/platform/db';
import { requireUser } from '@/platform/auth';
import { weddingFor } from '@/platform/data';
import { saveDayPlan } from '@/platform/actions/tools';
import { DayPlan } from '@/platform/DayPlan';
import { DAY_TEMPLATES, type DayRow } from '@/platform/tools';
import { Flash, Head, Shell } from '@/platform/ui';
import { fmtDate } from '@/platform/util';

export const metadata = { title: 'Wedding-day timeline' };
type P = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function Page({ searchParams }: P) {
  const sp = await searchParams;
  const u = await requireUser('couple');
  const w = (await weddingFor(u.id))!;
  const sql = await db();
  const [row] = await sql<{ plan: DayRow[] | null }[]>`select day_plan as plan from weddings where id = ${w.id}`;
  return (
    <Shell user={u} active="day">
      <Head title="Wedding-day timeline" kicker={w.date ? `The running order for ${fmtDate(w.date, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })} — share it with your suppliers` : 'Plan the running order of your day, then share it with your suppliers'} />
      <Flash sp={sp} />
      <DayPlan initial={row?.plan ?? []} templates={DAY_TEMPLATES} action={saveDayPlan} />
    </Shell>
  );
}

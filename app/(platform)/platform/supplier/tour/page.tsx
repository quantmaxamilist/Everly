import Link from 'next/link';
import { redirect } from 'next/navigation';
import Logo from '@/components/Logo';
import { requireUser } from '@/platform/auth';
import { supplierFor } from '@/platform/data';
import { finishTour } from '@/platform/actions/setup';
import { Submit } from '@/platform/client';
import { TOUR } from '@/platform/setup';
import { Tour } from '@/platform/Tour';
import w from '@/platform/setup.module.css';

export const metadata = { title: 'How Asteria works' };
type P = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function Page({ searchParams }: P) {
  const sp = await searchParams;
  const u = await requireUser('supplier');
  const sup = await supplierFor(u.id);
  if (!sup) redirect('/platform/login');
  const first = sp.first === '1';
  return (
    <div className={w.wrap}>
      <header className={w.top}>
        <div className={w.topIn}>
          <div className={w.topRow}>
            <Link href="/platform/supplier" aria-label="Your dashboard"><Logo height={22} /></Link>
            <span className={w.sp} />
            <form action={finishTour}><button className={w.later}>Skip the tour</button></form>
          </div>
        </div>
      </header>
      <div className={w.body} style={{ gridTemplateColumns: 'minmax(0, 1fr)', maxWidth: 1000 }}>
        <div className={w.card}>
          <div style={{ display: 'grid', gap: 6 }}>
            <span className={w.kick}>{first ? 'Listing submitted' : 'Quick tour'}</span>
            <h1 className={w.h1}>{first ? 'While we check your listing, here’s how Asteria works' : 'How Asteria works for suppliers'}</h1>
          </div>
          <Tour slides={TOUR} finish={<form action={finishTour}><Submit>Go to my dashboard</Submit></form>} />
        </div>
      </div>
    </div>
  );
}

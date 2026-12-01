import { redirect } from 'next/navigation';
import { requireUser } from '@/platform/auth';
import { supplierFor } from '@/platform/data';
import { setupOf } from '@/platform/setup';

/** /platform/supplier/setup → the first step that still needs doing */
export default async function Page() {
  const u = await requireUser('supplier');
  const sup = await supplierFor(u.id);
  if (!sup) redirect('/platform/login');
  const st = await setupOf(sup);
  redirect(`/platform/supplier/setup/${st.next}`);
}

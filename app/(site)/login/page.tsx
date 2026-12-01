import { redirect } from 'next/navigation';

/** The old placeholder log-in page — the real one lives in the platform now. */
export default function Page() {
  redirect('/platform/login');
}

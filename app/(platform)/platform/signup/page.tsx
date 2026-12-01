import Link from 'next/link';
import { redirect } from 'next/navigation';
import { dbConfigured } from '@/platform/db';
import { currentUser, hasGate, homeFor } from '@/platform/auth';
import { signupAction } from '@/platform/actions/auth';
import { AuthPage, Flash, s } from '@/platform/ui';
import { Submit } from '@/platform/client';

export const metadata = { title: 'Create an account' };
type P = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function Page({ searchParams }: P) {
  const sp = await searchParams;
  if (!dbConfigured() || !(await hasGate())) redirect('/platform');
  const u = await currentUser();
  if (u) redirect(homeFor(u.role));
  const role = sp.role === 'supplier' ? 'supplier' : 'couple';
  const v = (k: string) => (typeof sp[k] === 'string' ? (sp[k] as string) : '');
  return (
    <AuthPage>
      <div><p className={s.kicker}>Create your account</p><h1>{role === 'supplier' ? 'List your business' : 'Start planning'}</h1></div>
      <div className={s.roleSeg}>
        <Link href="/platform/signup?role=couple" className={role === 'couple' ? s.on : ''}>We’re a couple</Link>
        <Link href="/platform/signup?role=supplier" className={role === 'supplier' ? s.on : ''}>I’m a supplier</Link>
      </div>
      {role === 'supplier' && (
        <div className={s.notice} style={{ display: 'grid', gap: 6 }}>
          <b style={{ color: 'var(--olive-ink)' }}>Step 1 of 8 · about 10 minutes in total</b>
          <span className={s.muted} style={{ fontSize: '.84rem' }}>Create your login first. Then we&rsquo;ll walk you through your listing one step at a time &mdash; it saves as you go, so you can stop and finish another day.</span>
          <div className={s.bar}><span style={{ width: '5%' }} /></div>
        </div>
      )}
      <Flash sp={sp} />
      <form action={signupAction} className={s.form}>
        <input type="hidden" name="role" value={role} />
        <div className={s.field}><label htmlFor="nm">{role === 'supplier' ? 'Your name' : 'Your names'}</label><input id="nm" name="name" className={s.input} required defaultValue={v('name')} placeholder={role === 'couple' ? 'e.g. Sophie & James' : ''} autoComplete="name" /></div>
        {role === 'supplier' && <div className={s.field}><label htmlFor="bz">Business name</label><input id="bz" name="business" className={s.input} required /></div>}
        <div className={s.field}><label htmlFor="em">Email</label><input id="em" name="email" type="email" className={s.input} required defaultValue={v('email')} autoComplete="email" /></div>
        <div className={s.field}><label htmlFor="pw">Password <small>(at least 8 characters)</small></label><input id="pw" name="password" type="password" className={s.input} required minLength={8} autoComplete="new-password" /></div>
        {role === 'supplier' ? (
          <label className={s.check}><input type="checkbox" name="terms" required /><span>I agree to the <Link href="/supplier-terms" target="_blank">Supplier Terms</Link> and have read the <Link href="/privacy" target="_blank">Privacy Notice</Link>. I&rsquo;m authorised to accept them for this business.</span></label>
        ) : (
          <label className={s.check}><input type="checkbox" name="terms" required /><span>I&rsquo;m 18 or over and agree to the <Link href="/terms" target="_blank">Terms of Use</Link>. I&rsquo;ve read the <Link href="/privacy" target="_blank">Privacy Notice</Link>.</span></label>
        )}
        <Submit className={s.full} pending="Creating account…">{role === 'supplier' ? 'Create account & start my listing' : 'Create account'}</Submit>
      </form>
      <p className={s.muted}>Already have an account? <Link href="/platform/login">Log in</Link></p>
    </AuthPage>
  );
}

import type { Metadata } from 'next';
import A from '@/components/A';
import Icon from '@/components/Icon';
import s from '../inner.module.css';

export const metadata: Metadata = { title: 'Sign up', description: 'Create your free Asteria account — plan your wedding as a couple, or list your business as a wedding supplier.' };

const choices = [
  { to: '/platform/signup?role=couple', icon: 'heart', t: 'We’re a couple', d: 'Free for couples — budget planner, checklist, guest list and day timeline, ready now.', cta: 'Start planning' },
  { to: '/suppliers/join', icon: 'users', t: 'I’m a supplier', d: 'List your business step by step and join as a Founding Partner.', cta: 'List my business' },
];

export default function Page() {
  return (
    <section className={`sage ${s.auth}`}>
      <div className={s.chooseWrap}>
        <p className="eyebrow">Join Asteria</p>
        <h1>Are you<em>…</em></h1>
        <div className={s.choose}>
          {choices.map((c) => (
            <A key={c.to} to={c.to} className={s.choice}>
              <span className={s.choiceIc}><Icon name={c.icon} size={26} /></span>
              <b>{c.t}</b>
              <small>{c.d}</small>
              <span className={s.choiceCta}>{c.cta} <Icon name="arrow" size={16} /></span>
            </A>
          ))}
        </div>
        <p className={s.authAlt}>Already have an account? <A to="/platform/login">Log in</A> · Just looking? <A to="/start">Use the demo</A></p>
      </div>
    </section>
  );
}

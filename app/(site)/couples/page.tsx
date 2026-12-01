import type { Metadata } from 'next';
import PageHero from '@/components/PageHero';
import Features from '@/components/Features';
import Split from '@/components/Split';
import CtaBand from '@/components/CtaBand';
import A from '@/components/A';
import Icon from '@/components/Icon';
import s from '../inner.module.css';

export const metadata: Metadata = { title: 'For couples', description: 'Build your wedding with real venues and suppliers, compare options, and book and pay in one place. Free for couples.' };

const items = [
  { icon: 'search', t: 'Find venues & suppliers', d: 'Search by location, date, budget, guest numbers and style. Save favourites and shortlists.' },
  { icon: 'layers', t: 'Build your wedding', d: 'Add a venue, suppliers, packages and extras. See your total update as you go.' },
  { icon: 'compare', t: 'Compare builds', d: 'Create as many versions as you like and compare them side by side.' },
  { icon: 'users', t: 'Plan together', d: 'Invite your partner so you are both building the same wedding.' },
  { icon: 'card', t: 'Pay securely', d: 'Pay deposits and balances by card, with receipts and reminders.' },
  { icon: 'calendar', t: 'Checklist & timeline', d: 'Stay on track with a planning checklist, deadlines and your wedding-day timeline.' },
];

const perks = [
  { t: 'Plan straight away', d: 'Budget planner, checklist, guest list and day timeline are ready the moment you sign up.' },
  { t: 'Free for couples', d: 'Planning, building and comparing your wedding costs you nothing.' },
  { t: 'Help shape it', d: 'Tell us what you need — early couples help decide what we build next.' },
];

export default function Page() {
  return (
    <>
      <PageHero eyebrow="For couples" title={<>Plan less. <em>Enjoy more.</em></>} lead="Asteria brings your venue, suppliers, budget and bookings together, so you can spend less time on spreadsheets and more time looking forward to the day." img="/images/couple.jpg">
        <A to="/platform/signup?role=couple" className="btn">Start planning free <Icon name="arrow" /></A>
        <A to="/couple-preview" className="btn btn--ghost">Use demo</A>
      </PageHero>
      <section id="early-access" className={`section dark ${s.founding}`}>
        <div className={`container ${s.formWrap}`}>
          <div className={s.formSide}>
            <p className="eyebrow">Open now</p>
            <h2>Start <em>planning today</em></h2>
            <p className="lead">Asteria is open for couples. Your budget planner, checklist, guest list, supplier tracker and day timeline are ready now &mdash; and suppliers are joining every week.</p>
            <ul className={s.offer}>
              {perks.map((o) => <li key={o.t}><Icon name="check" /><span><b>{o.t}</b>{o.d}</span></li>)}
            </ul>
          </div>
          <div className={s.formCard}>
            <h3 className={s.formTitle}>Create your free account</h3>
            <p style={{ margin: '0 0 18px', opacity: .8 }}>It takes a minute. No card needed &mdash; Asteria is free for couples.</p>
            <A to="/platform/signup?role=couple" className="btn">Sign up free <Icon name="arrow" /></A>
            <p style={{ margin: '14px 0 0', fontSize: '.9rem', opacity: .75 }}>Already joined? <A to="/platform/login">Log in</A></p>
          </div>
        </div>
      </section>
      <section className="section sand">
        <div className="container">
          <div className="sh"><p className="eyebrow">What you get</p><h2 className="rv">Everything you need, <em>nothing you don&rsquo;t</em></h2></div>
          <Features items={items} />
        </div>
      </section>
      <section className="section">
        <div className="container">
          <Split eyebrow="Your budget, your way" title={<>Always know <em>the real cost</em></>} text="Add a budget and Asteria shows what is allocated and what is left with every choice. No budget? No problem — just build and see where you land." points={['Live totals as you build', 'Spend breakdown by supplier', 'Smart suggestions to save money']} img="/images/bouquet2.jpg" alt="Bride holding a white bouquet" />
        </div>
      </section>
      <CtaBand title="Start building your wedding" text="Free for couples. Plan your budget, checklist, guests and day — suppliers are joining now." primary={{ to: '/platform/signup?role=couple', label: 'Sign up free' }} secondary={{ to: '/couple-preview', label: 'Use demo' }} />
    </>
  );
}

'use client';
import { useState } from 'react';
import Link from 'next/link';
import Icon from '@/components/Icon';
import s from './p.module.css';
import w from './setup.module.css';

type Slide = { icon: string; title: string; href: string; body: string; tips: readonly string[]; img?: string };

/** Step-through tutorial of the supplier features. */
export function Tour({ slides, finish }: { slides: readonly Slide[]; finish: React.ReactNode }) {
  const [i, setI] = useState(0);
  const x = slides[i];
  const last = i === slides.length - 1;
  return (
    <div className={w.tour}>
      <div className={w.dots} role="tablist" aria-label="Tour steps">
        {slides.map((sl, n) => <button key={sl.title} type="button" role="tab" aria-selected={n === i} aria-label={`${n + 1}. ${sl.title}`} className={n === i ? w.on : ''} onClick={() => setI(n)} />)}
      </div>
      <div className={w.tourTwo}>
        <div className={w.slide}>
          <div className={w.ico}><Icon name={x.icon} /></div>
          <span className={w.kick}>{i + 1} of {slides.length}</span>
          <h2 className={w.h1}>{x.title}</h2>
          <p>{x.body}</p>
          <ul className={w.tips}>{x.tips.map((t) => <li key={t}><Icon name="check" />{t}</li>)}</ul>
          <Link href={x.href} className={s.muted} style={{ fontSize: '.86rem' }}>Open {x.title.toLowerCase()} →</Link>
        </div>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {x.img && <a href={x.img} target="_blank" rel="noreferrer" className={w.shot} title="Open full size"><img src={x.img} alt={`Example: ${x.title}`} /></a>}
      </div>
      <div className={w.foot}>
        {i > 0 && <button type="button" className={`${s.btn} ${s.ghost}`} onClick={() => setI(i - 1)}>Back</button>}
        <span className={w.sp} />
        {last ? finish : <button type="button" className={s.btn} onClick={() => setI(i + 1)}>Next <Icon name="arrow" /></button>}
      </div>
    </div>
  );
}

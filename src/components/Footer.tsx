import A from './A';
import Logo from './Logo';
import { nav, site } from '@/lib/site';
import s from './Footer.module.css';

export default function Footer() {
  return (
    <footer className={`dark ${s.ft}`}>
      <div className={`container ${s.top}`}>
        <div className={s.brand}>
          <Logo white height={46} />
          <p>{site.tagline}</p>
        </div>
        <div className={s.cols}>
          <div>
            <p className={s.h}>Asteria</p>
            <ul>{nav.map((n) => <li key={n.path}><A to={n.path}>{n.label}</A></li>)}<li><A to="/contact">Contact</A></li></ul>
          </div>
          <div>
            <p className={s.h}>Get started</p>
            <ul>
              <li><A to="/platform/signup?role=couple">Start planning — couples</A></li>
              <li><A to="/suppliers/join">List your business — suppliers</A></li>
              <li><A to="/platform/login">Log in</A></li>
              <li><A to="/start">Use demo</A></li>
            </ul>
          </div>
          <div>
            <p className={s.h}>Say hello</p>
            <ul><li><a href={`mailto:${site.email}`}>{site.email}</a></li></ul>
          </div>
        </div>
      </div>
      <div className={`container ${s.bot}`}>
        <p>© {new Date().getFullYear()} Asteria Events Ltd · Company no. 17554727</p>
        <p><A to="/terms">Terms</A> · <A to="/privacy">Privacy</A> · <A to="/supplier-terms">Supplier terms</A></p>
      </div>
    </footer>
  );
}

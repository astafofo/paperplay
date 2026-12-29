import { Link } from 'react-router-dom';
import { Wordmark } from './Wordmark';

export function Footer() {
  return (
    <footer className="site-footer">
      <div className="site-footer__fold" aria-hidden="true" />
      <div className="site-footer__inner container">
        <div className="site-footer__brand">
          <Wordmark className="wordmark--footer" />
          <p>
            Eight small games, folded with care and laid out on the table. Free to play, never asking
            who you are.
          </p>
        </div>
        <nav className="site-footer__nav" aria-label="Footer">
          <Link to="/#collection">The collection</Link>
          <Link to="/#featured">Featured game</Link>
          <Link to="/folio">Your folio</Link>
          <Link to="/#shelf">Your shelf</Link>
        </nav>
        <div className="site-footer__note">
          <div className="site-footer__swatches" aria-hidden="true">
            <span style={{ background: 'var(--c-coral)' }} />
            <span style={{ background: 'var(--c-sage)' }} />
            <span style={{ background: 'var(--c-sky)' }} />
            <span style={{ background: 'var(--c-honey)' }} />
          </div>
          <p>No accounts. No adverts. No tracking. Progress stays in this browser.</p>
          <p className="site-footer__fine">© {new Date().getFullYear()} PaperPlay</p>
        </div>
      </div>
    </footer>
  );
}

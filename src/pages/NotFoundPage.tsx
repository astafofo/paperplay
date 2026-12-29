import { Link } from 'react-router-dom';
import { ArrowLeft, Compass } from 'lucide-react';
import { SiteHeader } from '../components/SiteHeader';
import { Footer } from '../components/Footer';
import { usePageTitle } from '../lib/hooks';

export function NotFoundPage() {
  usePageTitle('Sheet not found');
  return (
    <div className="folio-page">
      <SiteHeader />
      <main id="main" className="container">
        <div className="state-panel sheet" style={{ marginTop: '10vh' }}>
          <span className="eyebrow">404 · Sheet not found</span>
          <h1>
            This page was <em>folded away.</em>
          </h1>
          <p>
            The address you followed does not match any page on the table. The eight games are still
            right where you left them.
          </p>
          <div className="row row--wrap" style={{ justifyContent: 'center' }}>
            <Link to="/" className="btn btn--coral">
              <ArrowLeft size={16} aria-hidden="true" /> Back to PaperPlay
            </Link>
            <Link to="/#collection" className="btn btn--paper">
              <Compass size={16} aria-hidden="true" /> Browse the collection
            </Link>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}

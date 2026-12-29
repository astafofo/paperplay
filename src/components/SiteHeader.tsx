import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Menu, Settings, Volume2, VolumeX, X, BookOpenText } from 'lucide-react';
import { Wordmark } from './Wordmark';
import { SettingsDialog } from './SettingsDialog';
import { progressStore, useProgress } from '../lib/store';

const NAV = [
  { to: '/#collection', label: 'The collection' },
  { to: '/#featured', label: 'Featured game' },
  { to: '/folio', label: 'Your folio' },
];

export function SiteHeader() {
  const { settings } = useProgress();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [menuOpen]);

  return (
    <header className="site-header">
      <div className="site-header__inner container">
        <Link to="/" className="brand-link" aria-label="PaperPlay — home">
          <Wordmark />
        </Link>

        <nav className="site-nav" aria-label="Primary">
          {NAV.map((item) => (
            <Link key={item.to} to={item.to} className="site-nav__link" onClick={() => setMenuOpen(false)}>
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="site-header__actions">
          <button
            type="button"
            className="icon-btn icon-btn--sm"
            aria-label={settings.sound ? 'Mute sound effects' : 'Unmute sound effects'}
            aria-pressed={!settings.sound}
            onClick={() => progressStore.setSetting('sound', !settings.sound)}
            title={settings.sound ? 'Sound on' : 'Sound off'}
          >
            {settings.sound ? <Volume2 aria-hidden="true" /> : <VolumeX aria-hidden="true" />}
          </button>
          <button
            type="button"
            className="icon-btn icon-btn--sm"
            aria-label="Open settings"
            onClick={() => setSettingsOpen(true)}
            title="Settings"
          >
            <Settings aria-hidden="true" />
          </button>
          <Link to="/folio" className="btn btn--paper btn--sm site-header__folio">
            <BookOpenText size={15} aria-hidden="true" /> Your folio
          </Link>
          <button
            type="button"
            className="icon-btn icon-btn--sm site-header__menu"
            aria-label={menuOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={menuOpen}
            aria-controls="mobile-nav"
            onClick={() => setMenuOpen((v) => !v)}
          >
            {menuOpen ? <X aria-hidden="true" /> : <Menu aria-hidden="true" />}
          </button>
        </div>
      </div>

      {menuOpen ? (
        <nav id="mobile-nav" className="mobile-nav" aria-label="Mobile">
          {NAV.map((item, index) => (
            <Link key={item.to} to={item.to} className="mobile-nav__link" onClick={() => setMenuOpen(false)}>
              <span className="mobile-nav__index">0{index + 1}</span>
              {item.label}
            </Link>
          ))}
        </nav>
      ) : null}

      <SettingsDialog open={settingsOpen} onClose={() => setSettingsOpen(false)} />
    </header>
  );
}

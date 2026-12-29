import { lazy, Suspense, useEffect } from 'react';
import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ToastHost } from './components/ToastHost';
import { useAudioBridge, useEffectiveReducedMotion } from './lib/hooks';
import { useProgress } from './lib/store';

const HomePage = lazy(() => import('./pages/HomePage'));
const FolioPage = lazy(() => import('./pages/FolioPage'));
const GameShell = lazy(() => import('./pages/GameShell'));
const NotFoundPage = lazy(() => import('./pages/NotFoundPage').then((m) => ({ default: m.NotFoundPage })));

const THEME_COLORS: Record<string, string> = {
  rice: '#F5EFE4',
  sora: '#E9F0F4',
  matcha: '#EDF0E4',
  sakura: '#F7EBE5',
  honey: '#F6EEDB',
  sumi: '#252320',
};

function PageLoader() {
  return (
    <div className="page-loader" role="status" aria-live="polite">
      <svg viewBox="0 0 40 40" className="page-loader__mark" aria-hidden="true">
        <polygon points="3,27 19,11 29,21 14,36" fill="var(--c-coral)" stroke="var(--ink)" strokeWidth="1.8" />
        <polygon points="19,11 29,2 34,21 29,21" fill="var(--c-honey)" stroke="var(--ink)" strokeWidth="1.8" />
        <polygon points="29,21 35,17 33,27 27,29" fill="var(--c-coral)" stroke="var(--ink)" strokeWidth="1.8" />
      </svg>
      <span className="page-loader__label">Unfolding the sheet…</span>
    </div>
  );
}

function ScrollManager() {
  const { pathname, hash } = useLocation();

  useEffect(() => {
    if (hash) {
      const timer = window.setTimeout(() => {
        const target = document.getElementById(decodeURIComponent(hash.slice(1)));
        if (target) target.scrollIntoView({ behavior: 'auto', block: 'start' });
      }, 90);
      return () => window.clearTimeout(timer);
    }
    window.scrollTo(0, 0);
    return undefined;
  }, [pathname, hash]);

  return null;
}

function AppRoutes() {
  const location = useLocation();
  return (
    <ErrorBoundary key={location.pathname}>
      <Suspense fallback={<PageLoader />}>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/folio" element={<FolioPage />} />
          <Route path="/play/:gameId" element={<GameShell />} />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </Suspense>
    </ErrorBoundary>
  );
}

function ThemeBridge() {
  const { settings } = useProgress();
  const reducedMotion = useEffectiveReducedMotion();
  useAudioBridge();

  useEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = settings.theme;
    root.dataset.motion = reducedMotion ? 'reduce' : 'full';
    root.style.colorScheme = settings.theme === 'sumi' ? 'dark' : 'light';
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', THEME_COLORS[settings.theme] ?? THEME_COLORS.rice);
  }, [settings.theme, reducedMotion]);

  return null;
}

export default function App() {
  return (
    <BrowserRouter>
      <ThemeBridge />
      <ScrollManager />
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <AppRoutes />
      <ToastHost />
    </BrowserRouter>
  );
}

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Expand,
  Pause,
  Play,
  RotateCcw,
  Shrink,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { GAME_BY_ID, isGameId, type CatalogGame } from '../games/catalog';
import { GAME_COMPONENTS } from '../games/registry';
import { GameProvider, type GameContextValue, type GamePhase } from '../games/GameContext';
import { ErrorBoundary } from '../components/ErrorBoundary';
import { audioEngine } from '../lib/audio';
import { formatBest } from '../lib/format';
import { useEffectiveReducedMotion, usePageTitle } from '../lib/hooks';
import { progressStore, useProgress } from '../lib/store';
import { isTypingTarget } from '../games/types';
import { NotFoundPage } from './NotFoundPage';

const GAME_FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

function GameLoading({ title }: { title: string }) {
  return (
    <div className="game-loading" role="status" aria-live="polite">
      <svg viewBox="0 0 40 40" className="page-loader__mark" aria-hidden="true">
        <polygon points="3,27 19,11 29,21 14,36" fill="var(--c-coral)" stroke="var(--ink)" strokeWidth="1.8" />
        <polygon points="19,11 29,2 34,21 29,21" fill="var(--c-honey)" stroke="var(--ink)" strokeWidth="1.8" />
      </svg>
      <span className="page-loader__label">Unfolding {title}…</span>
    </div>
  );
}

function GameShellInner({ meta }: { meta: CatalogGame }) {
  const navigate = useNavigate();
  const state = useProgress();
  const reducedMotion = useEffectiveReducedMotion();
  const content = GAME_COMPONENTS[meta.id];

  const [paused, setPaused] = useState(false);
  const [phase, setPhase] = useState<GamePhase>('title');
  const [restartKey, setRestartKey] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const shellRef = useRef<HTMLDivElement>(null);
  const pauseCardRef = useRef<HTMLDivElement>(null);
  const resumeRef = useRef<HTMLButtonElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  usePageTitle(meta.title);

  const soundOn = state.settings.sound;
  const sfx = useCallback<GameContextValue['sfx']>(
    (name) => {
      if (soundOn) audioEngine.playSfx(name);
    },
    [soundOn],
  );
  const beginSession = useCallback(() => progressStore.beginSession(meta.id), [meta.id]);
  const recordActiveTime = useCallback(
    (seconds: number) => progressStore.recordActiveTime(meta.id, seconds),
    [meta.id],
  );
  const recordScore = useCallback<GameContextValue['recordScore']>(
    (score, options) => progressStore.recordScore(meta.id, score, options),
    [meta.id],
  );
  const exit = useCallback(() => {
    navigate('/');
  }, [navigate]);
  const restart = useCallback(() => {
    setPaused(false);
    setPhase('playing');
    setRestartKey((key) => key + 1);
    sfx('page');
  }, [sfx]);

  const togglePause = useCallback(() => {
    if (phase !== 'playing') return;
    setPaused((value) => !value);
    sfx('tap');
  }, [phase, sfx]);

  // Keyboard pause (P or Escape) while a round is live.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.repeat || event.metaKey || event.ctrlKey || event.altKey) return;
      if (isTypingTarget(event.target)) return;
      if (event.code === 'KeyP' || event.key === 'Escape') {
        if (phase !== 'playing') return;
        event.preventDefault();
        setPaused((value) => !value);
        audioEngine.playSfx('tap');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [phase]);

  // Pause automatically when the tab loses visibility.
  useEffect(() => {
    const onVisibility = () => {
      if (document.hidden && phase === 'playing') setPaused(true);
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [phase]);

  // Focus management and focus trap for the pause sheet.
  useEffect(() => {
    if (!paused) return;
    previousFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const focusTimer = window.setTimeout(() => resumeRef.current?.focus(), 40);

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Tab' || !pauseCardRef.current) return;
      const nodes = Array.from(pauseCardRef.current.querySelectorAll<HTMLElement>(GAME_FOCUSABLE));
      if (nodes.length === 0) return;
      const first = nodes[0];
      const last = nodes[nodes.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    window.addEventListener('keydown', onKeyDown, true);
    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener('keydown', onKeyDown, true);
      previousFocusRef.current?.focus?.();
    };
  }, [paused]);

  // Fullscreen tracking and guaranteed exit on route change/unmount.
  useEffect(() => {
    const el = shellRef.current;
    const onChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement && el && el.contains(document.fullscreenElement)));
    };
    document.addEventListener('fullscreenchange', onChange);
    return () => {
      document.removeEventListener('fullscreenchange', onChange);
      if (document.fullscreenElement && el && el.contains(document.fullscreenElement)) {
        void document.exitFullscreen().catch(() => undefined);
      }
    };
  }, []);

  const toggleFullscreen = () => {
    const el = shellRef.current;
    if (!el) return;
    if (document.fullscreenElement) {
      void document.exitFullscreen().catch(() => undefined);
    } else {
      void el.requestFullscreen().catch(() => undefined);
    }
    sfx('tap');
  };

  const canFullscreen = typeof document !== 'undefined' && Boolean(document.fullscreenEnabled);
  const progress = state.games[meta.id];
  const best = formatBest(meta.id, progress);

  const contextValue = useMemo<GameContextValue>(
    () => ({
      gameId: meta.id,
      paused,
      phase,
      reducedMotion,
      sfx,
      recordScore,
      beginSession,
      recordActiveTime,
      setPhase,
      setPaused,
      restart,
      exit,
    }),
    [meta.id, paused, phase, reducedMotion, sfx, recordScore, beginSession, recordActiveTime, restart, exit],
  );

  const GameComponent = content;

  return (
    <div className="game-shell" ref={shellRef} data-accent={meta.accent}>
      <header className="game-bar">
        <div className="game-bar__left">
          <Link to="/" className="icon-btn icon-btn--sm" aria-label="Back to PaperPlay home" onClick={() => sfx('page')}>
            <ArrowLeft aria-hidden="true" />
          </Link>
          <div className="game-bar__title">
            <span className="game-bar__eyebrow">
              Plate {meta.plate} · {meta.category}
            </span>
            <h1>{meta.title}</h1>
          </div>
        </div>

        <div className="game-bar__right">
          {progress?.plays ? (
            <span className="game-bar__best" title={best}>
              <span>Best</span> {best}
            </span>
          ) : null}
          <button
            type="button"
            className="icon-btn icon-btn--sm"
            aria-label={soundOn ? 'Mute sound effects' : 'Unmute sound effects'}
            aria-pressed={!soundOn}
            title={soundOn ? 'Sound on' : 'Sound off'}
            onClick={() => progressStore.setSetting('sound', !soundOn)}
          >
            {soundOn ? <Volume2 aria-hidden="true" /> : <VolumeX aria-hidden="true" />}
          </button>
          <button
            type="button"
            className="icon-btn icon-btn--sm"
            aria-label={paused ? 'Resume game' : 'Pause game'}
            title={paused ? 'Resume (Esc)' : 'Pause (Esc or P)'}
            disabled={phase !== 'playing'}
            onClick={togglePause}
          >
            {paused ? <Play aria-hidden="true" /> : <Pause aria-hidden="true" />}
          </button>
          <button
            type="button"
            className="icon-btn icon-btn--sm"
            aria-label="Restart game"
            title="Restart"
            disabled={phase === 'title' && restartKey === 0}
            onClick={restart}
          >
            <RotateCcw aria-hidden="true" />
          </button>
          {canFullscreen ? (
            <button
              type="button"
              className="icon-btn icon-btn--sm game-bar__fullscreen"
              aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
              title={isFullscreen ? 'Exit fullscreen' : 'Fullscreen'}
              onClick={toggleFullscreen}
            >
              {isFullscreen ? <Shrink aria-hidden="true" /> : <Expand aria-hidden="true" />}
            </button>
          ) : null}
        </div>
      </header>

      <div className="game-stage">
        <ErrorBoundary key={`${meta.id}-${restartKey}`} onExit={exit}>
          <Suspense fallback={<GameLoading title={meta.title} />}>
            <GameProvider value={contextValue}>
              <GameComponent key={restartKey} autoStart={restartKey > 0} />
            </GameProvider>
          </Suspense>
        </ErrorBoundary>

        {paused && phase === 'playing' ? (
          <div className="pause-overlay">
            <div
              className="pause-card"
              ref={pauseCardRef}
              role="dialog"
              aria-modal="true"
              aria-labelledby="pause-title"
            >
              <span className="tape" style={{ top: '-12px', left: '50%', transform: 'translateX(-50%) rotate(-2deg)' }} aria-hidden="true" />
              <span className="eyebrow">Paused · {meta.title}</span>
              <h2 id="pause-title">Take a breath.</h2>
              <p>Nothing moves while you’re here. Pick up exactly where you folded off.</p>
              <div className="pause-card__controls">
                <div>
                  <span className="pause-card__controls-label">Keyboard</span>
                  {meta.controls.keyboard}
                </div>
                <div>
                  <span className="pause-card__controls-label">Touch</span>
                  {meta.controls.touch}
                </div>
              </div>
              <div className="pause-card__actions">
                <button
                  type="button"
                  ref={resumeRef}
                  className="btn btn--coral"
                  data-autofocus
                  onClick={() => {
                    setPaused(false);
                    sfx('tap');
                  }}
                >
                  <Play size={16} fill="currentColor" aria-hidden="true" /> Resume
                </button>
                <button type="button" className="btn btn--paper" onClick={restart}>
                  <RotateCcw size={16} aria-hidden="true" /> Restart
                </button>
                <button type="button" className="btn btn--ghost" onClick={exit}>
                  Leave table
                </button>
              </div>
              <p className="pause-card__hint">Esc or P to resume</p>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}

export default function GameShell() {
  const { gameId } = useParams();
  if (!isGameId(gameId)) return <NotFoundPage />;
  return <GameShellInner key={gameId} meta={GAME_BY_ID[gameId]} />;
}

import { useEffect, useRef } from 'react';
import { useGame, type GamePhase } from './GameContext';

/**
 * Counts a play session once a round begins and logs active seconds while the
 * round is live. Pausing, ending, hiding the tab or leaving the route stops the clock.
 */
export function useGameSession(phase: GamePhase, paused: boolean): void {
  const { beginSession, recordActiveTime } = useGame();

  const startedRef = useRef(false);
  const pendingMs = useRef(0);
  const lastTick = useRef<number | null>(null);

  useEffect(() => {
    if (phase !== 'title' && !startedRef.current) {
      startedRef.current = true;
      beginSession();
    }
  }, [phase, beginSession]);

  useEffect(() => {
    if (phase !== 'playing' || paused) return;

    lastTick.current = performance.now();

    const flush = () => {
      if (lastTick.current === null) return;
      const now = performance.now();
      pendingMs.current += Math.max(0, now - lastTick.current);
      lastTick.current = now;
      if (pendingMs.current >= 1000) {
        const seconds = Math.floor(pendingMs.current / 1000);
        pendingMs.current -= seconds * 1000;
        recordActiveTime(seconds);
      }
    };

    const timer = window.setInterval(flush, 5000);
    const onVisibility = () => flush();
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      flush();
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisibility);
      lastTick.current = null;
    };
  }, [phase, paused, recordActiveTime]);

  useEffect(
    () => () => {
      if (pendingMs.current >= 1000) {
        const seconds = Math.floor(pendingMs.current / 1000);
        pendingMs.current -= seconds * 1000;
        recordActiveTime(seconds);
      }
    },
    [recordActiveTime],
  );
}

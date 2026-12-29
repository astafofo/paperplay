import { useEffect, useSyncExternalStore } from 'react';
import { audioEngine, type SfxName } from './audio';
import { useProgress } from './store';

const REDUCED_QUERY = '(prefers-reduced-motion: reduce)';

export function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    (onChange) => {
      if (typeof window === 'undefined' || !window.matchMedia) return () => undefined;
      const mql = window.matchMedia(query);
      mql.addEventListener('change', onChange);
      return () => mql.removeEventListener('change', onChange);
    },
    () => (typeof window !== 'undefined' && window.matchMedia ? window.matchMedia(query).matches : false),
    () => false,
  );
}

export function useEffectiveReducedMotion(): boolean {
  const { settings } = useProgress();
  const systemReduced = useMediaQuery(REDUCED_QUERY);
  if (settings.reducedMotion === 'reduce') return true;
  if (settings.reducedMotion === 'off') return false;
  return systemReduced;
}

export function usePageTitle(title: string): void {
  useEffect(() => {
    const previous = document.title;
    document.title = title ? `${title} — PaperPlay` : 'PaperPlay — Small games, beautifully folded';
    return () => {
      document.title = previous;
    };
  }, [title]);
}

/** Keeps the audio engine in step with user settings and browser visibility. */
export function useAudioBridge(): { play: (name: SfxName) => void } {
  const { settings } = useProgress();

  useEffect(() => {
    audioEngine.setEnabled(settings.sound, settings.music);
  }, [settings.sound, settings.music]);

  useEffect(() => {
    const prime = () => audioEngine.prime();
    const onVisibility = () => audioEngine.setHidden(document.hidden);
    window.addEventListener('pointerdown', prime, { passive: true });
    window.addEventListener('keydown', prime);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('pointerdown', prime);
      window.removeEventListener('keydown', prime);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  return { play: (name: SfxName) => audioEngine.playSfx(name) };
}

export function playSfx(name: SfxName): void {
  audioEngine.playSfx(name);
}

export function useSfx(): (name: SfxName) => void {
  const { settings } = useProgress();
  return (name: SfxName) => {
    if (settings.sound) audioEngine.playSfx(name);
  };
}

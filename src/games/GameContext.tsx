import { createContext, useContext, type ReactNode } from 'react';
import type { SfxName } from '../lib/audio';
import type { RecordOptions } from '../lib/types';
import type { GameId } from './catalog';

export type GamePhase = 'title' | 'playing' | 'ended';

export interface GameContextValue {
  gameId: GameId;
  paused: boolean;
  phase: GamePhase;
  reducedMotion: boolean;
  sfx: (name: SfxName) => void;
  recordScore: (score: number, options?: RecordOptions) => void;
  beginSession: () => void;
  recordActiveTime: (seconds: number) => void;
  setPhase: (phase: GamePhase) => void;
  setPaused: (paused: boolean) => void;
  restart: () => void;
  exit: () => void;
}

const GameCtx = createContext<GameContextValue | null>(null);

export function GameProvider({ value, children }: { value: GameContextValue; children: ReactNode }) {
  return <GameCtx.Provider value={value}>{children}</GameCtx.Provider>;
}

export function useGame(): GameContextValue {
  const ctx = useContext(GameCtx);
  if (!ctx) throw new Error('useGame must be used inside a PaperPlay game shell.');
  return ctx;
}

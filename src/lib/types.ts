import type { GameId } from '../games/catalog';

export type ExtraValue = number | string | boolean | null;
export type ExtraMap = Record<string, ExtraValue>;

export interface GameProgress {
  bestScore: number;
  bestLabel: string;
  lastScore: number;
  lastLabel: string;
  plays: number;
  lastPlayed: number;
  activeSeconds: number;
  extra: ExtraMap;
}

export interface RecentEntry {
  gameId: GameId;
  at: number;
}

export interface Settings {
  sound: boolean;
  music: boolean;
  reducedMotion: 'system' | 'reduce' | 'off';
  theme: string;
}

export interface PlayerStats {
  totalPlays: number;
  totalSeconds: number;
  firstPlayedAt: number;
}

export interface ProgressState {
  version: 1;
  settings: Settings;
  favorites: GameId[];
  recent: RecentEntry[];
  games: Partial<Record<GameId, GameProgress>>;
  achievements: Record<string, number>;
  unlockedThemes: string[];
  stats: PlayerStats;
}

export interface UnlockNotice {
  type: 'achievement' | 'theme';
  id: string;
  title: string;
  description: string;
}

export interface RecordOptions {
  label?: string;
  extra?: ExtraMap;
  extraDelta?: Record<string, number>;
}

export interface AchievementDef {
  id: string;
  title: string;
  description: string;
  field: string;
  predicate: (state: ProgressState) => boolean;
}

export interface ThemeDef {
  id: string;
  name: string;
  blurb: string;
  swatches: [string, string, string];
  howTo: string;
  predicate: (state: ProgressState) => boolean;
}

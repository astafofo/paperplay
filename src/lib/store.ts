import { useSyncExternalStore } from 'react';
import { GAME_IDS, isGameId, type GameId } from '../games/catalog';
import { ACHIEVEMENTS } from './achievements';
import { DEFAULT_THEME_ID, THEMES } from './themes';
import type {
  ExtraMap,
  ExtraValue,
  GameProgress,
  ProgressState,
  RecordOptions,
  Settings,
  UnlockNotice,
} from './types';

export const STORAGE_KEY = 'paperplay.progress.v1';
export const NOTICE_EVENT = 'paperplay:notice';

export function makeDefaultState(): ProgressState {
  return {
    version: 1,
    settings: { sound: true, music: true, reducedMotion: 'system', theme: DEFAULT_THEME_ID },
    favorites: [],
    recent: [],
    games: {},
    achievements: {},
    unlockedThemes: [DEFAULT_THEME_ID],
    stats: { totalPlays: 0, totalSeconds: 0, firstPlayedAt: 0 },
  };
}

const DEFAULT_PROGRESS: GameProgress = {
  bestScore: 0,
  bestLabel: '',
  lastScore: 0,
  lastLabel: '',
  plays: 0,
  lastPlayed: 0,
  activeSeconds: 0,
  extra: {},
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function toNonNegNumber(value: unknown, fallback = 0): number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : fallback;
}

function isSafeExtraKey(key: string): boolean {
  return key.length <= 48 && key !== '__proto__' && key !== 'constructor' && key !== 'prototype';
}

function sanitizeExtra(raw: unknown): ExtraMap {
  if (!isRecord(raw)) return {};
  const out: ExtraMap = {};
  for (const [key, value] of Object.entries(raw)) {
    if (!isSafeExtraKey(key)) continue;
    if (typeof value === 'number' && Number.isFinite(value)) out[key] = value;
    else if (typeof value === 'string') out[key] = value.slice(0, 120);
    else if (typeof value === 'boolean') out[key] = value;
    else if (value === null) out[key] = null;
  }
  return out;
}

function normalizeGameProgress(raw: unknown): GameProgress {
  if (!isRecord(raw)) return { ...DEFAULT_PROGRESS, extra: {} };
  return {
    bestScore: toNonNegNumber(raw.bestScore),
    bestLabel: typeof raw.bestLabel === 'string' ? raw.bestLabel.slice(0, 80) : '',
    lastScore: toNonNegNumber(raw.lastScore),
    lastLabel: typeof raw.lastLabel === 'string' ? raw.lastLabel.slice(0, 80) : '',
    plays: Math.floor(toNonNegNumber(raw.plays)),
    lastPlayed: toNonNegNumber(raw.lastPlayed),
    activeSeconds: toNonNegNumber(raw.activeSeconds),
    extra: sanitizeExtra(raw.extra),
  };
}

function normalizeSettings(raw: unknown): Settings {
  const defaults = makeDefaultState().settings;
  if (!isRecord(raw)) return defaults;
  return {
    sound: typeof raw.sound === 'boolean' ? raw.sound : defaults.sound,
    music: typeof raw.music === 'boolean' ? raw.music : defaults.music,
    reducedMotion:
      raw.reducedMotion === 'reduce' || raw.reducedMotion === 'off' || raw.reducedMotion === 'system'
        ? raw.reducedMotion
        : 'system',
    theme: typeof raw.theme === 'string' ? raw.theme : defaults.theme,
  };
}

export function normalizeState(raw: unknown): ProgressState {
  const base = makeDefaultState();
  if (!isRecord(raw)) return base;

  const settings = normalizeSettings(raw.settings);
  const games: Partial<Record<GameId, GameProgress>> = {};
  if (isRecord(raw.games)) {
    for (const id of GAME_IDS) {
      if (isRecord(raw.games[id])) games[id] = normalizeGameProgress(raw.games[id]);
    }
  }

  const favorites = Array.isArray(raw.favorites)
    ? [...new Set(raw.favorites.filter(isGameId))].slice(0, GAME_IDS.length)
    : [];

  const recent: ProgressState['recent'] = [];
  if (Array.isArray(raw.recent)) {
    const seen = new Set<GameId>();
    for (const item of raw.recent) {
      if (!isRecord(item) || !isGameId(item.gameId) || seen.has(item.gameId)) continue;
      seen.add(item.gameId);
      recent.push({ gameId: item.gameId, at: toNonNegNumber(item.at) });
      if (recent.length >= 8) break;
    }
  }

  const achievements: Record<string, number> = {};
  const validAchievementIds = new Set(ACHIEVEMENTS.map((a) => a.id));
  if (isRecord(raw.achievements)) {
    for (const [id, at] of Object.entries(raw.achievements)) {
      if (validAchievementIds.has(id) && typeof at === 'number' && Number.isFinite(at)) {
        achievements[id] = at;
      }
    }
  }

  const statsRaw = isRecord(raw.stats) ? raw.stats : {};
  const stats = {
    totalPlays: Math.floor(toNonNegNumber(statsRaw.totalPlays)),
    totalSeconds: toNonNegNumber(statsRaw.totalSeconds),
    firstPlayedAt: toNonNegNumber(statsRaw.firstPlayedAt),
  };

  const candidate: ProgressState = {
    version: 1,
    settings,
    favorites,
    recent,
    games,
    achievements,
    unlockedThemes: [DEFAULT_THEME_ID],
    stats,
  };

  const storedThemes = Array.isArray(raw.unlockedThemes) ? raw.unlockedThemes : [];
  for (const theme of THEMES) {
    if (theme.id === DEFAULT_THEME_ID) continue;
    const wasStored = storedThemes.includes(theme.id);
    if ((wasStored || theme.predicate(candidate)) && theme.predicate(candidate)) {
      candidate.unlockedThemes.push(theme.id);
    }
  }
  candidate.settings.theme = candidate.unlockedThemes.includes(settings.theme)
    ? settings.theme
    : DEFAULT_THEME_ID;
  return candidate;
}

export function applyUnlocks(state: ProgressState): { state: ProgressState; notices: UnlockNotice[] } {
  const notices: UnlockNotice[] = [];
  const now = Date.now();
  let achievements = state.achievements;
  let unlockedThemes = state.unlockedThemes;
  let changed = false;

  for (const def of ACHIEVEMENTS) {
    if (!(def.id in achievements) && def.predicate(state)) {
      if (!changed) {
        achievements = { ...achievements };
        changed = true;
      }
      achievements[def.id] = now;
      notices.push({ type: 'achievement', id: def.id, title: def.title, description: def.description });
    }
  }

  let next: ProgressState = changed ? { ...state, achievements } : state;

  for (const theme of THEMES) {
    if (!unlockedThemes.includes(theme.id) && theme.predicate(next)) {
      if (unlockedThemes === next.unlockedThemes) unlockedThemes = [...unlockedThemes];
      unlockedThemes.push(theme.id);
      notices.push({ type: 'theme', id: theme.id, title: `${theme.name} unlocked`, description: theme.howTo });
    }
  }

  if (unlockedThemes !== next.unlockedThemes) {
    next = { ...next, unlockedThemes };
  }
  return { state: next, notices };
}

function readStored(): ProgressState {
  if (typeof window === 'undefined') return makeDefaultState();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return makeDefaultState();
    return normalizeState(JSON.parse(raw) as unknown);
  } catch {
    return makeDefaultState();
  }
}

function writeStored(state: ProgressState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Storage can be unavailable (private mode, quota). The session still works in memory.
  }
}

function emitNotices(notices: UnlockNotice[]): void {
  if (typeof window === 'undefined') return;
  for (const notice of notices) {
    window.dispatchEvent(new CustomEvent<UnlockNotice>(NOTICE_EVENT, { detail: notice }));
  }
}

let currentState: ProgressState = readStored();
const listeners = new Set<() => void>();

function commit(next: ProgressState, notices?: UnlockNotice[]): void {
  currentState = next;
  writeStored(next);
  for (const listener of listeners) listener();
  if (notices && notices.length > 0) {
    window.setTimeout(() => emitNotices(notices), 80);
  }
}

export const progressStore = {
  getSnapshot(): ProgressState {
    return currentState;
  },
  subscribe(listener: () => void): () => void {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
  beginSession(gameId: GameId): void {
    const prev = currentState;
    const now = Date.now();
    const game = prev.games[gameId] ?? { ...DEFAULT_PROGRESS, extra: {} };
    const updatedGame: GameProgress = {
      ...game,
      extra: { ...game.extra },
      plays: game.plays + 1,
      lastPlayed: now,
    };
    const nextBase: ProgressState = {
      ...prev,
      games: { ...prev.games, [gameId]: updatedGame },
      recent: [{ gameId, at: now }, ...prev.recent.filter((r) => r.gameId !== gameId)].slice(0, 8),
      stats: {
        ...prev.stats,
        totalPlays: prev.stats.totalPlays + 1,
        firstPlayedAt: prev.stats.firstPlayedAt || now,
      },
    };
    const { state, notices } = applyUnlocks(nextBase);
    commit(state, notices);
  },
  recordScore(gameId: GameId, score: number, options: RecordOptions = {}): void {
    const prev = currentState;
    const safeScore = Math.max(0, Math.round(Number.isFinite(score) ? score : 0));
    const game = prev.games[gameId] ?? { ...DEFAULT_PROGRESS, extra: {} };
    const isBest = safeScore > game.bestScore;
    const extra: ExtraMap = { ...game.extra, ...sanitizeExtra(options.extra) };

    if (options.extraDelta) {
      for (const [key, delta] of Object.entries(options.extraDelta)) {
        if (!isSafeExtraKey(key) || !Number.isFinite(delta)) continue;
        const old = typeof extra[key] === 'number' ? (extra[key] as number) : 0;
        extra[key] = old + delta;
      }
    }

    const label = options.label?.slice(0, 80);
    const updatedGame: GameProgress = {
      ...game,
      bestScore: isBest ? safeScore : game.bestScore,
      bestLabel: isBest && label ? label : game.bestLabel || label || '',
      lastScore: safeScore,
      lastLabel: label ?? game.lastLabel,
      extra,
    };
    const nextBase: ProgressState = {
      ...prev,
      games: { ...prev.games, [gameId]: updatedGame },
    };
    const { state, notices } = applyUnlocks(nextBase);
    commit(state, notices);
  },
  recordActiveTime(gameId: GameId, seconds: number): void {
    if (!Number.isFinite(seconds)) return;
    const safe = Math.max(0, Math.min(seconds, 60 * 60 * 6));
    if (safe < 1) return;
    const prev = currentState;
    const game = prev.games[gameId] ?? { ...DEFAULT_PROGRESS, extra: {} };
    const nextBase: ProgressState = {
      ...prev,
      games: {
        ...prev.games,
        [gameId]: { ...game, activeSeconds: game.activeSeconds + safe },
      },
      stats: { ...prev.stats, totalSeconds: prev.stats.totalSeconds + safe },
    };
    const { state, notices } = applyUnlocks(nextBase);
    commit(state, notices);
  },
  toggleFavorite(gameId: GameId): void {
    const prev = currentState;
    const favorites = prev.favorites.includes(gameId)
      ? prev.favorites.filter((id) => id !== gameId)
      : [...prev.favorites, gameId];
    const nextBase: ProgressState = { ...prev, favorites };
    const { state, notices } = applyUnlocks(nextBase);
    commit(state, notices);
  },
  setSetting<K extends keyof Settings>(key: K, value: Settings[K]): void {
    const prev = currentState;
    const nextBase: ProgressState = { ...prev, settings: { ...prev.settings, [key]: value } };
    const { state, notices } = applyUnlocks(nextBase);
    commit(state, notices);
  },
  exportData(): string {
    return JSON.stringify(currentState, null, 2);
  },
  importData(raw: string): { ok: true } | { ok: false; error: string } {
    let parsed: unknown;
    try {
      parsed = JSON.parse(raw) as unknown;
    } catch {
      return { ok: false, error: 'That file is not valid JSON.' };
    }
    if (!isRecord(parsed) || parsed.version !== 1 || !isRecord(parsed.games) || !isRecord(parsed.stats)) {
      return { ok: false, error: 'This does not look like a PaperPlay progress export.' };
    }
    const normalized = normalizeState(parsed);
    const { state } = applyUnlocks(normalized);
    commit(state);
    return { ok: true };
  },
  reset(): void {
    const fresh = makeDefaultState();
    commit(fresh);
  },
};

export function useProgress(): ProgressState {
  return useSyncExternalStore(progressStore.subscribe, progressStore.getSnapshot, progressStore.getSnapshot);
}

export function useGameProgress(gameId: GameId): GameProgress | undefined {
  return useProgress().games[gameId];
}

export function mergeExtra(base: ExtraMap, patch: ExtraMap): ExtraMap {
  return { ...base, ...patch };
}

export function asExtraValue(value: unknown): ExtraValue {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string' || typeof value === 'boolean') return value;
  return null;
}

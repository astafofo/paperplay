import { afterEach, describe, expect, it, vi } from 'vitest';
import { GAME_IDS } from '../games/catalog';
import { ACHIEVEMENTS } from './achievements';
import { THEMES } from './themes';
import type { GameProgress, ProgressState, UnlockNotice } from './types';

interface HarnessOptions {
  stored?: unknown;
  rawStored?: string;
  throwOnRead?: boolean;
  throwOnWrite?: boolean;
}

interface Harness {
  store: typeof import('./store');
  data: Map<string, string>;
  events: Array<{ type: string; detail: UnlockNotice }>;
  flushNotices: () => void;
  pendingTimers: () => number;
  storedState: () => Record<string, unknown> | undefined;
  setNow: (value: number) => void;
  getItemCalls: () => number;
  setItemCalls: () => number;
}

const KEY = 'paperplay.progress.v1';

async function createHarness(options: HarnessOptions = {}): Promise<Harness> {
  vi.restoreAllMocks();
  const data = new Map<string, string>();
  if (options.rawStored !== undefined) data.set(KEY, options.rawStored);
  else if (options.stored !== undefined) data.set(KEY, JSON.stringify(options.stored));

  const events: Array<{ type: string; detail: UnlockNotice }> = [];
  const timers: Array<() => void> = [];
  let getItemCalls = 0;
  let setItemCalls = 0;
  let now = 1_000_000;
  vi.spyOn(Date, 'now').mockImplementation(() => now);

  const fakeWindow = {
    localStorage: {
      getItem(key: string) {
        getItemCalls += 1;
        if (options.throwOnRead) throw new Error('storage disabled');
        return data.has(key) ? data.get(key)! : null;
      },
      setItem(key: string, value: string) {
        setItemCalls += 1;
        if (options.throwOnWrite) throw new Error('quota exceeded');
        data.set(key, String(value));
      },
      removeItem(key: string) {
        data.delete(key);
      },
      clear() {
        data.clear();
      },
    },
    setTimeout(callback: () => void) {
      timers.push(callback);
      return timers.length;
    },
    dispatchEvent(event: Event) {
      events.push({ type: event.type, detail: (event as CustomEvent<UnlockNotice>).detail });
      return true;
    },
  };

  vi.stubGlobal('window', fakeWindow);
  vi.resetModules();
  const store = await import('./store');

  return {
    store,
    data,
    events,
    flushNotices() {
      const queued = timers.splice(0);
      for (const callback of queued) callback();
    },
    pendingTimers: () => timers.length,
    storedState() {
      const raw = data.get(KEY);
      return raw === undefined ? undefined : (JSON.parse(raw) as Record<string, unknown>);
    },
    setNow(value: number) {
      now = value;
    },
    getItemCalls: () => getItemCalls,
    setItemCalls: () => setItemCalls,
  };
}

function makeGame(patch: Partial<GameProgress> = {}): GameProgress {
  return {
    bestScore: 0,
    bestLabel: '',
    lastScore: 0,
    lastLabel: '',
    plays: 0,
    lastPlayed: 0,
    activeSeconds: 0,
    extra: {},
    ...patch,
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.resetModules();
});

describe('default state and storage loading', () => {
  it('exposes the version-1 default shape with fresh containers', async () => {
    const h = await createHarness();
    expect(h.store.STORAGE_KEY).toBe(KEY);
    expect(h.store.NOTICE_EVENT).toBe('paperplay:notice');

    const state = h.store.makeDefaultState();
    expect(state).toEqual({
      version: 1,
      settings: { sound: true, music: true, reducedMotion: 'system', theme: 'rice' },
      favorites: [],
      recent: [],
      games: {},
      achievements: {},
      unlockedThemes: ['rice'],
      stats: { totalPlays: 0, totalSeconds: 0, firstPlayedAt: 0 },
    });
    expect(h.store.progressStore.getSnapshot()).toEqual(state);
    expect(h.getItemCalls()).toBe(1);
    expect(h.setItemCalls()).toBe(0);

    const second = h.store.makeDefaultState();
    expect(second).not.toBe(state);
    expect(second.settings).not.toBe(state.settings);
    expect(second.favorites).not.toBe(state.favorites);
    expect(second.recent).not.toBe(state.recent);
    expect(second.games).not.toBe(state.games);
    expect(second.achievements).not.toBe(state.achievements);
    expect(second.unlockedThemes).not.toBe(state.unlockedThemes);
    expect(second.stats).not.toBe(state.stats);
  });

  it('loads and normalizes an existing saved state at module init', async () => {
    const h = await createHarness({
      stored: {
        version: 1,
        settings: { sound: false, music: false, reducedMotion: 'reduce', theme: 'rice' },
        favorites: ['match', 'blocks'],
        recent: [
          { gameId: 'match', at: 50 },
          { gameId: 'blocks', at: 40 },
        ],
        games: {
          match: {
            bestScore: 320,
            bestLabel: 'Nice',
            lastScore: 120,
            lastLabel: 'Okay',
            plays: 4,
            lastPlayed: 55,
            activeSeconds: 90,
            extra: { completed: 2 },
          },
        },
        achievements: { 'first-fold': 11 },
        unlockedThemes: ['rice'],
        stats: { totalPlays: 4, totalSeconds: 90, firstPlayedAt: 10 },
      },
    });
    const snapshot = h.store.progressStore.getSnapshot();
    expect(snapshot.settings).toEqual({ sound: false, music: false, reducedMotion: 'reduce', theme: 'rice' });
    expect(snapshot.favorites).toEqual(['match', 'blocks']);
    expect(snapshot.recent).toEqual([
      { gameId: 'match', at: 50 },
      { gameId: 'blocks', at: 40 },
    ]);
    expect(snapshot.games.match).toEqual({
      bestScore: 320,
      bestLabel: 'Nice',
      lastScore: 120,
      lastLabel: 'Okay',
      plays: 4,
      lastPlayed: 55,
      activeSeconds: 90,
      extra: { completed: 2 },
    });
    expect(snapshot.achievements).toEqual({ 'first-fold': 11 });
    expect(snapshot.unlockedThemes).toEqual(['rice']);
    expect(snapshot.stats).toEqual({ totalPlays: 4, totalSeconds: 90, firstPlayedAt: 10 });
  });

  it('falls back to defaults for empty, corrupt, non-object or unreadable storage', async () => {
    const empty = await createHarness();
    const expected = empty.store.makeDefaultState();
    expect(empty.store.progressStore.getSnapshot()).toEqual(expected);

    const corrupt = await createHarness({ rawStored: '{"version": 1, ' });
    expect(corrupt.store.progressStore.getSnapshot()).toEqual(expected);

    const array = await createHarness({ rawStored: '[]' });
    expect(array.store.progressStore.getSnapshot()).toEqual(expected);

    const unreadable = await createHarness({ throwOnRead: true });
    expect(unreadable.store.progressStore.getSnapshot()).toEqual(expected);
  });

  it('keeps working in memory when storage writes fail', async () => {
    const h = await createHarness({ throwOnWrite: true });
    const p = h.store.progressStore;
    expect(() => {
      p.beginSession('match');
      p.recordScore('match', 200);
    }).not.toThrow();
    expect(p.getSnapshot().games.match?.plays).toBe(1);
    expect(p.getSnapshot().games.match?.bestScore).toBe(200);
    expect(h.data.size).toBe(0);
    expect(h.pendingTimers()).toBe(1);
    h.flushNotices();
    expect(h.events.map((e) => e.detail.id)).toEqual(['first-fold']);
  });
});

describe('settings and subscriptions', () => {
  it('persists sound, music and reduced-motion settings across a reload', async () => {
    const h = await createHarness();
    const p = h.store.progressStore;
    p.setSetting('sound', false);
    p.setSetting('music', false);
    p.setSetting('reducedMotion', 'reduce');

    expect(p.getSnapshot().settings).toEqual({
      sound: false,
      music: false,
      reducedMotion: 'reduce',
      theme: 'rice',
    });
    expect(h.storedState()!.settings).toEqual({
      sound: false,
      music: false,
      reducedMotion: 'reduce',
      theme: 'rice',
    });

    const reloaded = await createHarness({ stored: h.storedState() });
    expect(reloaded.store.progressStore.getSnapshot().settings).toEqual({
      sound: false,
      music: false,
      reducedMotion: 'reduce',
      theme: 'rice',
    });

    reloaded.store.progressStore.setSetting('reducedMotion', 'off');
    expect(reloaded.storedState()!.settings).toMatchObject({ reducedMotion: 'off' });
  });

  it('falls back to the default theme when a saved selection is still locked', async () => {
    const h = await createHarness();
    const p = h.store.progressStore;
    p.setSetting('theme', 'sumi');
    expect(p.getSnapshot().settings.theme).toBe('sumi');
    const saved = h.storedState();

    const reloaded = await createHarness({ stored: saved });
    expect(reloaded.store.progressStore.getSnapshot().settings.theme).toBe('rice');
  });

  it('keeps an unlocked theme selection across reloads', async () => {
    const h = await createHarness();
    const p = h.store.progressStore;
    p.beginSession('match');
    p.beginSession('blocks');
    p.beginSession('dash');
    expect(p.getSnapshot().unlockedThemes).toEqual(['rice', 'sora']);
    p.setSetting('theme', 'sora');
    const saved = h.storedState();

    const reloaded = await createHarness({ stored: saved });
    const snapshot = reloaded.store.progressStore.getSnapshot();
    expect(snapshot.unlockedThemes).toEqual(['rice', 'sora']);
    expect(snapshot.settings.theme).toBe('sora');
  });

  it('notifies subscribers on each commit and stops after unsubscribe', async () => {
    const h = await createHarness();
    const p = h.store.progressStore;
    const first = vi.fn();
    const second = vi.fn();
    const unsubscribeFirst = p.subscribe(first);
    const unsubscribeSecond = p.subscribe(second);

    const before = p.getSnapshot();
    p.setSetting('sound', false);
    expect(first).toHaveBeenCalledTimes(1);
    expect(second).toHaveBeenCalledTimes(1);
    expect(p.getSnapshot()).not.toBe(before);
    expect(p.getSnapshot().settings.sound).toBe(false);

    unsubscribeFirst();
    p.setSetting('sound', true);
    expect(first).toHaveBeenCalledTimes(1);
    expect(second).toHaveBeenCalledTimes(2);

    unsubscribeSecond();
    p.setSetting('sound', false);
    expect(second).toHaveBeenCalledTimes(2);
  });
});

describe('favorites', () => {
  it('toggles favorites on and off, deduplicates and persists', async () => {
    const h = await createHarness();
    const p = h.store.progressStore;
    p.toggleFavorite('match');
    expect(p.getSnapshot().favorites).toEqual(['match']);
    p.toggleFavorite('blocks');
    expect(p.getSnapshot().favorites).toEqual(['match', 'blocks']);
    expect(h.storedState()!.favorites).toEqual(['match', 'blocks']);
    p.toggleFavorite('match');
    expect(p.getSnapshot().favorites).toEqual(['blocks']);
    p.toggleFavorite('blocks');
    expect(p.getSnapshot().favorites).toEqual([]);
    p.toggleFavorite('match');
    p.toggleFavorite('match');
    expect(p.getSnapshot().favorites).toEqual([]);
  });

  it('unlocks Curator once two favorites are kept and emits a deferred notice', async () => {
    const h = await createHarness();
    const p = h.store.progressStore;
    p.toggleFavorite('match');
    h.flushNotices();
    expect(p.getSnapshot().achievements.curator).toBeUndefined();
    expect(h.events).toEqual([]);

    p.toggleFavorite('blocks');
    expect(p.getSnapshot().achievements.curator).toBe(1_000_000);
    expect(h.pendingTimers()).toBe(1);
    expect(h.events).toEqual([]);
    h.flushNotices();
    expect(h.events).toEqual([
      {
        type: 'paperplay:notice',
        detail: {
          type: 'achievement',
          id: 'curator',
          title: 'Curator',
          description: 'Keep two favourites on your shelf.',
        },
      },
    ]);

    p.toggleFavorite('match');
    h.flushNotices();
    expect(p.getSnapshot().achievements.curator).toBe(1_000_000);
    expect(h.events).toHaveLength(1);
  });
});

describe('beginSession, recent games and stats', () => {
  it('increments plays, sets lastPlayed and updates totals', async () => {
    const h = await createHarness();
    const p = h.store.progressStore;
    const before = p.getSnapshot();
    h.setNow(1000);
    p.beginSession('blocks');

    const first = p.getSnapshot();
    expect(first).not.toBe(before);
    expect(before.games.blocks).toBeUndefined();
    expect(first.games.blocks).toEqual({
      bestScore: 0,
      bestLabel: '',
      lastScore: 0,
      lastLabel: '',
      plays: 1,
      lastPlayed: 1000,
      activeSeconds: 0,
      extra: {},
    });
    expect(first.stats).toEqual({ totalPlays: 1, totalSeconds: 0, firstPlayedAt: 1000 });
    expect(first.recent).toEqual([{ gameId: 'blocks', at: 1000 }]);

    h.setNow(2000);
    p.beginSession('blocks');
    const second = p.getSnapshot();
    expect(second.games.blocks?.plays).toBe(2);
    expect(second.games.blocks?.lastPlayed).toBe(2000);
    expect(second.stats).toEqual({ totalPlays: 2, totalSeconds: 0, firstPlayedAt: 1000 });
    expect(second.recent).toEqual([{ gameId: 'blocks', at: 2000 }]);
  });

  it('keeps score data intact while counting a new session', async () => {
    const h = await createHarness();
    const p = h.store.progressStore;
    p.recordScore('blocks', 450, { label: 'Steady', extra: { lines: 4 } });
    h.setNow(3000);
    p.beginSession('blocks');
    const game = p.getSnapshot().games.blocks!;
    expect(game).toMatchObject({
      bestScore: 450,
      bestLabel: 'Steady',
      lastScore: 450,
      lastLabel: 'Steady',
      plays: 1,
      lastPlayed: 3000,
      extra: { lines: 4 },
    });
  });

  it('orders recent games most-recent-first with deduplication', async () => {
    const h = await createHarness();
    const p = h.store.progressStore;
    h.setNow(100);
    p.beginSession('match');
    h.setNow(200);
    p.beginSession('blocks');
    h.setNow(300);
    p.beginSession('dash');
    h.setNow(400);
    p.beginSession('blocks');

    expect(p.getSnapshot().recent).toEqual([
      { gameId: 'blocks', at: 400 },
      { gameId: 'dash', at: 300 },
      { gameId: 'match', at: 100 },
    ]);
    expect(p.getSnapshot().games.blocks?.lastPlayed).toBe(400);
    expect(p.getSnapshot().games.match?.lastPlayed).toBe(100);
  });

  it('caps recent at eight unique games and stores it', async () => {
    const h = await createHarness();
    const p = h.store.progressStore;
    const order = [...GAME_IDS].reverse();
    order.forEach((id, index) => {
      h.setNow(500 + index);
      p.beginSession(id);
    });
    const recent = p.getSnapshot().recent;
    expect(recent).toHaveLength(8);
    // The last game played (GAME_IDS[0]) sits at the front of recent.
    expect(recent.map((r) => r.gameId)).toEqual([...GAME_IDS]);
    expect(new Set(recent.map((r) => r.gameId)).size).toBe(8);
    expect(h.storedState()!.recent).toEqual(recent);
  });

  it('unlocks First Fold on the first session and emits one deferred notice', async () => {
    const h = await createHarness();
    const p = h.store.progressStore;
    p.beginSession('match');
    expect(p.getSnapshot().achievements['first-fold']).toBe(1_000_000);
    expect(h.pendingTimers()).toBe(1);
    expect(h.events).toEqual([]);
    h.flushNotices();
    expect(h.events).toEqual([
      {
        type: 'paperplay:notice',
        detail: {
          type: 'achievement',
          id: 'first-fold',
          title: 'First Fold',
          description: 'Begin any game on the table.',
        },
      },
    ]);

    h.setNow(2000);
    p.beginSession('match');
    h.flushNotices();
    expect(p.getSnapshot().achievements['first-fold']).toBe(1_000_000);
    expect(h.events).toHaveLength(1);
    expect(h.pendingTimers()).toBe(0);
  });

  it('unlocks Sora Blue on the third distinct game and persists it', async () => {
    const h = await createHarness();
    const p = h.store.progressStore;
    p.beginSession('match');
    expect(p.getSnapshot().unlockedThemes).toEqual(['rice']);
    p.beginSession('blocks');
    expect(p.getSnapshot().unlockedThemes).toEqual(['rice']);
    p.beginSession('dash');
    expect(p.getSnapshot().unlockedThemes).toEqual(['rice', 'sora']);

    h.flushNotices();
    expect(h.events.map((e) => e.detail)).toEqual([
      { type: 'achievement', id: 'first-fold', title: 'First Fold', description: 'Begin any game on the table.' },
      { type: 'theme', id: 'sora', title: 'Sora Blue unlocked', description: 'Play three different games.' },
    ]);
    expect(h.storedState()!.unlockedThemes).toEqual(['rice', 'sora']);

    const reloaded = await createHarness({ stored: h.storedState() });
    expect(reloaded.store.progressStore.getSnapshot().unlockedThemes).toEqual(['rice', 'sora']);
  });

  it('unlocks Sumi Ink and The Whole Shelf after playing all eight games', async () => {
    const h = await createHarness();
    const p = h.store.progressStore;
    GAME_IDS.forEach((id, index) => {
      h.setNow(1000 + index);
      p.beginSession(id);
    });
    const snapshot = p.getSnapshot();
    expect(snapshot.unlockedThemes).toEqual(['rice', 'sora', 'sumi']);
    expect(snapshot.achievements['full-shelf']).toBe(1007);
    expect(snapshot.achievements['first-fold']).toBe(1000);
    expect(snapshot.achievements.regular).toBeUndefined();
    expect(snapshot.stats.totalPlays).toBe(8);
    expect(snapshot.games.chess?.plays).toBe(1);

    h.flushNotices();
    expect(h.events.map((e) => [e.detail.type, e.detail.id])).toEqual([
      ['achievement', 'first-fold'],
      ['theme', 'sora'],
      ['achievement', 'full-shelf'],
      ['theme', 'sumi'],
    ]);
    const fullShelf = h.events.find((e) => e.detail.id === 'full-shelf')!.detail;
    expect(fullShelf).toEqual({
      type: 'achievement',
      id: 'full-shelf',
      title: 'The Whole Shelf',
      description: 'Play all eight games at least once.',
    });
  });

  it('unlocks Settling In on the tenth session', async () => {
    const h = await createHarness();
    const p = h.store.progressStore;
    for (let i = 0; i < 9; i += 1) p.beginSession('maze');
    expect(p.getSnapshot().achievements.regular).toBeUndefined();
    expect(p.getSnapshot().stats.totalPlays).toBe(9);
    p.beginSession('maze');
    expect(p.getSnapshot().achievements.regular).toBe(1_000_000);
    expect(p.getSnapshot().stats.totalPlays).toBe(10);
  });
});

describe('recordScore', () => {
  it('tracks best and last scores and labels', async () => {
    const h = await createHarness();
    const p = h.store.progressStore;

    p.recordScore('match', 320, { label: 'Clean' });
    expect(p.getSnapshot().games.match).toEqual(makeGame({ bestScore: 320, bestLabel: 'Clean', lastScore: 320, lastLabel: 'Clean' }));

    p.recordScore('match', 180, { label: 'Slower' });
    expect(p.getSnapshot().games.match).toEqual(
      makeGame({ bestScore: 320, bestLabel: 'Clean', lastScore: 180, lastLabel: 'Slower' }),
    );

    p.recordScore('match', 500, { label: 'Brilliant' });
    expect(p.getSnapshot().games.match).toEqual(
      makeGame({ bestScore: 500, bestLabel: 'Brilliant', lastScore: 500, lastLabel: 'Brilliant' }),
    );
  });

  it('does not replace the best on a tie and preserves labels sensibly', async () => {
    const h = await createHarness();
    const p = h.store.progressStore;
    p.recordScore('match', 400, { label: 'First best' });
    p.recordScore('match', 400, { label: 'Tie run' });
    let game = p.getSnapshot().games.match!;
    expect(game.bestScore).toBe(400);
    expect(game.bestLabel).toBe('First best');
    expect(game.lastScore).toBe(400);
    expect(game.lastLabel).toBe('Tie run');

    p.recordScore('match', 250);
    game = p.getSnapshot().games.match!;
    expect(game.bestLabel).toBe('First best');
    expect(game.lastScore).toBe(250);
    expect(game.lastLabel).toBe('Tie run');

    p.recordScore('match', 600);
    game = p.getSnapshot().games.match!;
    expect(game.bestScore).toBe(600);
    expect(game.bestLabel).toBe('First best');
    expect(game.lastScore).toBe(600);

    p.recordScore('match', 100, { label: 'x'.repeat(100) });
    game = p.getSnapshot().games.match!;
    expect(game.lastLabel).toHaveLength(80);
    expect(game.bestLabel).toBe('First best');
  });

  it('rounds and clamps unsafe scores to non-negative integers', async () => {
    const h = await createHarness();
    const p = h.store.progressStore;
    p.recordScore('dash', 10.6, { label: 'Rounded' });
    expect(p.getSnapshot().games.dash!.bestScore).toBe(11);
    expect(p.getSnapshot().games.dash!.lastScore).toBe(11);

    p.recordScore('dash', -50);
    expect(p.getSnapshot().games.dash).toMatchObject({ bestScore: 11, lastScore: 0 });

    p.recordScore('dash', Number.NaN);
    expect(p.getSnapshot().games.dash).toMatchObject({ bestScore: 11, lastScore: 0 });

    p.recordScore('dash', Number.POSITIVE_INFINITY);
    expect(p.getSnapshot().games.dash).toMatchObject({ bestScore: 11, lastScore: 0 });

    p.recordScore('flight', 7.5);
    expect(p.getSnapshot().games.flight!.bestScore).toBe(8);
    p.recordScore('flight', 999999.4);
    expect(p.getSnapshot().games.flight!.bestScore).toBe(999999);
  });

  it('never increments plays, session totals, recent games or lastPlayed', async () => {
    const h = await createHarness();
    const p = h.store.progressStore;
    p.recordScore('blocks', 100, { label: 'Practice' });
    let snapshot = p.getSnapshot();
    expect(snapshot.games.blocks).toMatchObject({ plays: 0, lastPlayed: 0 });
    expect(snapshot.stats.totalPlays).toBe(0);
    expect(snapshot.recent).toEqual([]);

    h.setNow(5000);
    p.beginSession('blocks');
    p.recordScore('blocks', 250, { label: 'Real run' });
    snapshot = p.getSnapshot();
    expect(snapshot.games.blocks).toMatchObject({ plays: 1, lastPlayed: 5000, bestScore: 250, lastScore: 250 });
    expect(snapshot.stats.totalPlays).toBe(1);
    expect(snapshot.recent).toEqual([{ gameId: 'blocks', at: 5000 }]);
  });

  it('merges extra shallowly and keeps prior keys', async () => {
    const h = await createHarness();
    const p = h.store.progressStore;
    p.recordScore('blocks', 10, { extra: { lines: 3, bestLines: 3 } });
    p.recordScore('blocks', 20, { extra: { bestLines: 5, streak: 'hot' } });
    expect(p.getSnapshot().games.blocks!.extra).toEqual({ lines: 3, bestLines: 5, streak: 'hot' });
    p.recordScore('blocks', 30);
    expect(p.getSnapshot().games.blocks!.extra).toEqual({ lines: 3, bestLines: 5, streak: 'hot' });
  });

  it('sanitizes extra keys, values and long strings', async () => {
    const h = await createHarness();
    const p = h.store.progressStore;
    const rawExtra = JSON.parse('{"__proto__":1,"constructor":2,"prototype":3,"keep":true}') as Record<string, unknown>;
    rawExtra.nan = Number.NaN;
    rawExtra.inf = Number.POSITIVE_INFINITY;
    rawExtra.ninf = Number.NEGATIVE_INFINITY;
    rawExtra.obj = { nested: true };
    rawExtra.arr = [1, 2];
    rawExtra.undef = undefined;
    rawExtra.nil = null;
    rawExtra.yes = true;
    rawExtra.no = false;
    rawExtra.text = 'z'.repeat(200);
    rawExtra.short = 'keep';
    rawExtra.neg = -7;
    rawExtra['k'.repeat(49)] = 1;
    rawExtra['k'.repeat(48)] = 2;

    p.recordScore('blocks', 100, { extra: rawExtra as never });
    const extra = p.getSnapshot().games.blocks!.extra;
    expect(extra).toEqual({
      keep: true,
      nil: null,
      yes: true,
      no: false,
      text: 'z'.repeat(120),
      short: 'keep',
      neg: -7,
      ['k'.repeat(48)]: 2,
    });
    expect(Object.prototype.hasOwnProperty.call(extra, '__proto__')).toBe(false);
    expect(Object.prototype.hasOwnProperty.call(extra, 'constructor')).toBe(false);
    expect(Object.prototype.hasOwnProperty.call(extra, 'prototype')).toBe(false);
    expect(Object.keys(extra).sort()).toEqual(
      ['keep', 'nil', 'yes', 'no', 'text', 'short', 'neg', 'k'.repeat(48)].sort(),
    );

    // Invalid replacements do not clobber an existing valid value.
    p.recordScore('blocks', 50, { extra: { short: Number.NaN, fresh: {} } as never });
    expect(p.getSnapshot().games.blocks!.extra.short).toBe('keep');
    expect('fresh' in p.getSnapshot().games.blocks!.extra).toBe(false);

    // Exported/reloaded state applies the same sanitization.
    const exported = p.exportData();
    expect(exported).toContain('"short": "keep"');
  });

  it('applies extraDelta after merging extra and accumulates counters', async () => {
    const h = await createHarness();
    const p = h.store.progressStore;
    p.recordScore('match', 100, {
      extra: { completed: 1, lastRating: 'B' },
      extraDelta: { cleanClears: 1 },
    });
    expect(p.getSnapshot().games.match!.extra).toEqual({ completed: 1, lastRating: 'B', cleanClears: 1 });

    p.recordScore('match', 200, {
      extra: { lastRating: 'S', level: 2 },
      extraDelta: { completed: 1, cleanClears: 0, level: 3, totalStars: 12 },
    });
    expect(p.getSnapshot().games.match!.extra).toEqual({
      completed: 2,
      lastRating: 'S',
      cleanClears: 1,
      level: 5,
      totalStars: 12,
    });
  });

  it('skips non-finite deltas and treats non-numeric bases as zero', async () => {
    const h = await createHarness();
    const p = h.store.progressStore;
    p.recordScore('dash', 10, { extra: { lastRating: 'A' }, extraDelta: { runs: 2 } });
    p.recordScore('dash', 20, {
      extraDelta: {
        runs: Number.NaN,
        totalCranes: Number.POSITIVE_INFINITY,
        missing: Number.NEGATIVE_INFINITY,
        lastRating: 4,
        bonus: -3,
      },
    });
    expect(p.getSnapshot().games.dash!.extra).toEqual({ lastRating: 4, runs: 2, bonus: -3 });
  });

  it('unlocks several achievements from one score and emits ordered notices once', async () => {
    const h = await createHarness();
    const p = h.store.progressStore;
    p.recordScore('blocks', 3000, { extra: { lines: 25, tripleClears: 1 } });
    const snapshot = p.getSnapshot();
    expect(snapshot.achievements['blocks-3000']).toBe(1_000_000);
    expect(snapshot.achievements['paper-sweeper']).toBe(1_000_000);
    expect(snapshot.achievements['three-in-a-row']).toBe(1_000_000);
    expect(h.pendingTimers()).toBe(1);
    h.flushNotices();
    expect(h.events.map((e) => e.detail.id)).toEqual(['paper-sweeper', 'three-in-a-row', 'blocks-3000']);

    p.recordScore('blocks', 3500, { extra: { lines: 27, tripleClears: 2 } });
    h.flushNotices();
    expect(h.events).toHaveLength(3);
    expect(h.pendingTimers()).toBe(0);
    expect(p.getSnapshot().achievements['blocks-3000']).toBe(1_000_000);
  });

  it('unlocks a theme when score achievements cross its threshold', async () => {
    const h = await createHarness();
    const p = h.store.progressStore;
    p.recordScore('blocks', 3000, { extra: { lines: 25, tripleClears: 1 } });
    h.flushNotices();
    expect(p.getSnapshot().unlockedThemes).toEqual(['rice']);
    const before = h.events.length;

    p.recordScore('match', 500, { extra: { completed: 1 } });
    const snapshot = p.getSnapshot();
    expect(snapshot.achievements['match-made']).toBe(1_000_000);
    expect(snapshot.unlockedThemes).toEqual(['rice', 'matcha']);
    h.flushNotices();
    expect(h.events.slice(before).map((e) => e.detail)).toEqual([
      { type: 'achievement', id: 'match-made', title: 'Match Made', description: 'Clear a full table in Paper Match.' },
      { type: 'theme', id: 'matcha', title: 'Matcha unlocked', description: 'Earn four achievements.' },
    ]);
  });
});

describe('recordActiveTime', () => {
  it('accumulates per-game and total active seconds', async () => {
    const h = await createHarness();
    const p = h.store.progressStore;
    p.recordActiveTime('maze', 12.5);
    p.recordActiveTime('maze', 30);
    p.recordActiveTime('golf', 60);
    const snapshot = p.getSnapshot();
    expect(snapshot.games.maze).toEqual(makeGame({ activeSeconds: 42.5 }));
    expect(snapshot.games.golf).toEqual(makeGame({ activeSeconds: 60 }));
    expect(snapshot.stats.totalSeconds).toBe(102.5);
    expect(snapshot.stats.totalPlays).toBe(0);
  });

  it('ignores sub-second or negative durations and clamps at six hours per call', async () => {
    const h = await createHarness();
    const p = h.store.progressStore;
    const listener = vi.fn();
    p.subscribe(listener);

    p.recordActiveTime('match', 0);
    p.recordActiveTime('match', 0.99);
    p.recordActiveTime('match', -50);
    expect(listener).not.toHaveBeenCalled();
    expect(p.getSnapshot().games.match).toBeUndefined();
    expect(p.getSnapshot().stats.totalSeconds).toBe(0);

    p.recordActiveTime('match', 1);
    expect(p.getSnapshot().games.match?.activeSeconds).toBe(1);
    expect(listener).toHaveBeenCalledTimes(1);

    p.recordActiveTime('match', 7 * 60 * 60);
    expect(p.getSnapshot().games.match?.activeSeconds).toBe(1 + 21600);
    expect(p.getSnapshot().stats.totalSeconds).toBe(1 + 21600);
    expect(listener).toHaveBeenCalledTimes(2);

    p.recordActiveTime('dash', 0.5);
    expect(p.getSnapshot().games.dash).toBeUndefined();
    expect(listener).toHaveBeenCalledTimes(2);
  });

  it('ignores non-finite durations instead of corrupting totals', async () => {
    const h = await createHarness();
    const p = h.store.progressStore;
    p.recordActiveTime('match', 30);
    p.recordActiveTime('match', Number.NaN);
    const snapshot = p.getSnapshot();
    expect(snapshot.games.match?.activeSeconds).toBe(30);
    expect(snapshot.stats.totalSeconds).toBe(30);
    expect(Number.isFinite(snapshot.stats.totalSeconds)).toBe(true);
  });

  it('unlocks A Long Afternoon once total active time reaches thirty minutes', async () => {
    const h = await createHarness();
    const p = h.store.progressStore;
    p.recordActiveTime('maze', 1000);
    expect(p.getSnapshot().achievements['long-afternoon']).toBeUndefined();
    p.recordActiveTime('blocks', 800);
    expect(p.getSnapshot().stats.totalSeconds).toBe(1800);
    expect(p.getSnapshot().achievements['long-afternoon']).toBe(1_000_000);
    h.flushNotices();
    expect(h.events).toEqual([
      {
        type: 'paperplay:notice',
        detail: {
          type: 'achievement',
          id: 'long-afternoon',
          title: 'A Long Afternoon',
          description: 'Spend thirty minutes at the table.',
        },
      },
    ]);
  });
});

describe('reset', () => {
  it('clears all progress back to defaults, persists and notifies', async () => {
    const h = await createHarness();
    const p = h.store.progressStore;
    const listener = vi.fn();
    p.subscribe(listener);
    p.beginSession('match');
    p.recordScore('match', 500, { label: 'Best', extra: { completed: 1 }, extraDelta: { cleanClears: 1 } });
    p.toggleFavorite('match');
    p.recordActiveTime('match', 120);
    p.setSetting('sound', false);
    h.flushNotices();
    listener.mockClear();

    p.reset();
    const fresh = h.store.makeDefaultState();
    expect(p.getSnapshot()).toEqual(fresh);
    expect(listener).toHaveBeenCalledTimes(1);
    expect(h.storedState()).toEqual(JSON.parse(JSON.stringify(fresh)));
    expect(h.pendingTimers()).toBe(0);
  });
});

describe('exportData and importData', () => {
  it('exports pretty-printed JSON of the live state', async () => {
    const h = await createHarness();
    const p = h.store.progressStore;
    p.beginSession('blocks');
    p.recordScore('blocks', 1200, { label: 'Tidy', extra: { lines: 12 } });
    p.setSetting('music', false);
    const exported = p.exportData();
    expect(exported).toBe(JSON.stringify(p.getSnapshot(), null, 2));
    expect(JSON.parse(exported).version).toBe(1);
    expect(JSON.parse(exported).games.blocks.bestScore).toBe(1200);
  });

  it('rejects malformed JSON and wrong shapes without changing state', async () => {
    const h = await createHarness();
    const p = h.store.progressStore;
    const listener = vi.fn();
    p.subscribe(listener);
    p.beginSession('match');
    const before = p.getSnapshot();
    listener.mockClear();
    const writesBefore = h.setItemCalls();

    expect(p.importData('{not json')).toEqual({ ok: false, error: 'That file is not valid JSON.' });
    const invalidPayloads = [
      'null',
      '[]',
      '"hello"',
      '42',
      JSON.stringify({ version: 2, games: {}, stats: {} }),
      JSON.stringify({ version: '1', games: {}, stats: {} }),
      JSON.stringify({ games: {}, stats: {} }),
      JSON.stringify({ version: 1, stats: {} }),
      JSON.stringify({ version: 1, games: {} }),
      JSON.stringify({ version: 1, games: [], stats: {} }),
      JSON.stringify({ version: 1, games: {}, stats: [] }),
      JSON.stringify({ version: 1, games: null, stats: {} }),
      JSON.stringify({ version: 1, games: {}, stats: null }),
    ];
    for (const raw of invalidPayloads) {
      expect(p.importData(raw)).toEqual({
        ok: false,
        error: 'This does not look like a PaperPlay progress export.',
      });
      expect(p.getSnapshot()).toBe(before);
    }
    expect(listener).not.toHaveBeenCalled();
    expect(h.setItemCalls()).toBe(writesBefore);
  });

  it('round-trips a valid exported state', async () => {
    const h = await createHarness();
    const p = h.store.progressStore;
    h.setNow(1000);
    p.beginSession('match');
    h.setNow(2000);
    p.recordScore('match', 800, { label: 'Pair pro', extra: { completed: 1, lastRating: 'S' } });
    h.setNow(3000);
    p.beginSession('blocks');
    p.recordScore('blocks', 1500, { label: 'Blocky', extra: { lines: 14 } });
    h.setNow(4000);
    p.beginSession('dash');
    p.recordScore('dash', 350, { label: 'Fast', extra: { bestCranes: 12 } });
    p.toggleFavorite('match');
    p.toggleFavorite('blocks');
    p.recordActiveTime('match', 600);
    p.setSetting('sound', false);
    p.setSetting('reducedMotion', 'reduce');
    p.setSetting('theme', 'sora');
    h.flushNotices();

    const exported = p.exportData();
    const expected = JSON.parse(exported) as ProgressState;
    expect(expected.unlockedThemes).toEqual(['rice', 'sora', 'matcha']);
    expect(Object.keys(expected.achievements).sort()).toEqual(
      ['crane-catcher', 'curator', 'first-fold', 'match-made', 'valley-runner'].sort(),
    );

    const fresh = await createHarness();
    const fp = fresh.store.progressStore;
    const listener = vi.fn();
    fp.subscribe(listener);
    expect(fp.importData(exported)).toEqual({ ok: true });
    expect(listener).toHaveBeenCalledTimes(1);
    expect(fp.getSnapshot()).toEqual(expected);
    expect(fresh.storedState()).toEqual(expected as unknown as Record<string, unknown>);
    expect(fresh.pendingTimers()).toBe(0);
  });

  it('normalizes hostile or partial imports and drops unknown ids', async () => {
    const h = await createHarness();
    const blocksExtra = JSON.parse('{"__proto__":1,"constructor":2,"prototype":3,"keep":true}') as Record<
      string,
      unknown
    >;
    blocksExtra['k'.repeat(49)] = 1;
    blocksExtra['k'.repeat(48)] = 2;
    blocksExtra.long = 'y'.repeat(150);
    blocksExtra.obj = { nested: true };
    blocksExtra.arr = [1, 2];

    const raw = {
      version: 1,
      settings: { sound: 'yes', music: false, reducedMotion: 'sideways', theme: 'nonexistent' },
      favorites: ['match', 'match', 'bogus', 42, 'blocks'],
      recent: [
        { gameId: 'dash', at: 30 },
        { gameId: 'dash', at: 25 },
        { gameId: 'bogus', at: 20 },
        { gameId: 'match', at: -5 },
        'not-an-object',
        { gameId: 'blocks', at: 'yesterday' },
      ],
      games: {
        match: {
          bestScore: -10,
          bestLabel: 5,
          lastScore: 'x',
          lastLabel: ['a'],
          plays: 3.9,
          lastPlayed: -1,
          activeSeconds: -4,
          extra: { ok: 1 },
        },
        blocks: { bestScore: 250, plays: 2, extra: blocksExtra },
        unknown: { bestScore: 999 },
      },
      achievements: { 'first-fold': 100, 'not-real': 5, regular: 'soon' },
      unlockedThemes: ['rice', 'sumi', 'matcha', 'sora', 'bogus'],
      stats: { totalPlays: 5.8, totalSeconds: -2, firstPlayedAt: Number.POSITIVE_INFINITY },
    };

    expect(h.store.progressStore.importData(JSON.stringify(raw))).toEqual({ ok: true });
    const snapshot = h.store.progressStore.getSnapshot();
    expect(snapshot.version).toBe(1);
    expect(snapshot.settings).toEqual({ sound: true, music: false, reducedMotion: 'system', theme: 'rice' });
    expect(snapshot.favorites).toEqual(['match', 'blocks']);
    expect(snapshot.recent).toEqual([
      { gameId: 'dash', at: 30 },
      { gameId: 'match', at: 0 },
      { gameId: 'blocks', at: 0 },
    ]);
    expect(Object.keys(snapshot.games).sort()).toEqual(['blocks', 'match']);
    expect(snapshot.games.match).toEqual(makeGame({ plays: 3, extra: { ok: 1 } }));
    expect(snapshot.games.blocks).toEqual(
      makeGame({
        bestScore: 250,
        plays: 2,
        extra: { keep: true, ['k'.repeat(48)]: 2, long: 'y'.repeat(120) },
      }),
    );
    // Two imported favorites also unlock Curator during import recalculation.
    expect(snapshot.achievements).toEqual({ 'first-fold': 100, curator: 1_000_000 });
    expect(snapshot.unlockedThemes).toEqual(['rice']);
    expect(snapshot.stats).toEqual({ totalPlays: 5, totalSeconds: 0, firstPlayedAt: 0 });
  });

  it('recalculates all unlocks from imported progress and rejects forged themes', async () => {
    const h = await createHarness();
    const games = {
      match: { plays: 10, bestScore: 500, extra: { completed: 1, cleanClears: 1 } },
      blocks: { plays: 1, bestScore: 3000, extra: { lines: 25, tripleClears: 1 } },
      dash: { plays: 1, bestScore: 300, extra: { bestCranes: 12 } },
      flight: { plays: 1, bestScore: 500, extra: { bestStars: 20 } },
      maze: { plays: 1, extra: { levels: 1, rounds: 1 } },
      stack: { plays: 1, extra: { bestHeight: 20 } },
      chess: { plays: 1, extra: { aiWins: 1, sharpWins: 1, localGames: 1 } },
      golf: { plays: 1, extra: { goodRounds: 1, aces: 1 } },
    };
    const raw = {
      version: 1,
      settings: { sound: true, music: true, reducedMotion: 'system', theme: 'rice' },
      favorites: ['match', 'blocks'],
      recent: [],
      games,
      achievements: {},
      unlockedThemes: [],
      stats: { totalPlays: 19, totalSeconds: 1800, firstPlayedAt: 5 },
    };
    expect(h.store.progressStore.importData(JSON.stringify(raw))).toEqual({ ok: true });
    const snapshot = h.store.progressStore.getSnapshot();
    expect(Object.keys(snapshot.achievements).sort()).toEqual(ACHIEVEMENTS.map((a) => a.id).sort());
    for (const def of ACHIEVEMENTS) expect(snapshot.achievements[def.id]).toBe(1_000_000);
    expect([...snapshot.unlockedThemes].sort()).toEqual(THEMES.map((t) => t.id).sort());
    expect(snapshot.unlockedThemes).toHaveLength(THEMES.length);

    const forged = await createHarness({
      stored: {
        version: 1,
        games: {},
        stats: {},
        achievements: [],
        unlockedThemes: THEMES.map((t) => t.id),
      },
    });
    expect(forged.store.progressStore.getSnapshot().unlockedThemes).toEqual(['rice']);
    expect(forged.store.progressStore.getSnapshot().achievements).toEqual({});
  });
});

describe('normalizeState and applyUnlocks', () => {
  it('replaces non-record input with the default state', async () => {
    const h = await createHarness();
    const defaults = h.store.makeDefaultState();
    for (const raw of [null, undefined, [], 'text', 42, true]) {
      expect(h.store.normalizeState(raw)).toEqual(defaults);
    }
  });

  it('sanitizes nested fields, caps lists and recalculates themes', async () => {
    const h = await createHarness();
    const raw = {
      version: 99,
      settings: { sound: 0, music: 'yes', reducedMotion: 'fast', theme: 'sora' },
      favorites: ['match', 'match', 'blocks', 'bogus', 'dash', 'flight', 'maze', 'stack', 'chess', 'golf', 42],
      recent: [
        { gameId: 'match', at: 1 },
        { gameId: 'match', at: 2 },
        { gameId: 'bogus', at: 3 },
        { gameId: 'blocks', at: 4 },
        { gameId: 'dash', at: 5 },
        { gameId: 'flight', at: 6 },
        { gameId: 'maze', at: 7 },
        { gameId: 'stack', at: 8 },
        { gameId: 'chess', at: 9 },
        { gameId: 'golf', at: 10 },
        null,
      ],
      games: {
        match: {
          bestScore: 100.5,
          bestLabel: 'b'.repeat(100),
          lastScore: 50,
          lastLabel: 'l'.repeat(100),
          plays: 2.9,
          lastPlayed: 123,
          activeSeconds: 45.5,
          extra: { ok: 'text', long: 'x'.repeat(130), bad: { a: 1 }, ['z'.repeat(60)]: 1 },
        },
        blocks: 'not a record',
        bogus: { bestScore: 1 },
      },
      achievements: { 'first-fold': 10, 'match-made': 20, 'not-real': 30, 'clean-sweep': Number.NaN },
      unlockedThemes: ['rice', 'sora', 'sumi'],
      stats: { totalPlays: 3.7, totalSeconds: 12.5, firstPlayedAt: Number.NaN },
    };
    const state = h.store.normalizeState(raw);
    expect(state.version).toBe(1);
    expect(state.settings).toEqual({ sound: true, music: true, reducedMotion: 'system', theme: 'rice' });
    expect(state.favorites).toEqual(['match', 'blocks', 'dash', 'flight', 'maze', 'stack', 'chess', 'golf']);
    expect(state.recent).toEqual([
      { gameId: 'match', at: 1 },
      { gameId: 'blocks', at: 4 },
      { gameId: 'dash', at: 5 },
      { gameId: 'flight', at: 6 },
      { gameId: 'maze', at: 7 },
      { gameId: 'stack', at: 8 },
      { gameId: 'chess', at: 9 },
      { gameId: 'golf', at: 10 },
    ]);
    expect(state.games.match).toEqual({
      bestScore: 100.5,
      bestLabel: 'b'.repeat(80),
      lastScore: 50,
      lastLabel: 'l'.repeat(80),
      plays: 2,
      lastPlayed: 123,
      activeSeconds: 45.5,
      extra: { ok: 'text', long: 'x'.repeat(120) },
    });
    expect(state.games.blocks).toBeUndefined();
    expect(Object.keys(state.games)).toEqual(['match']);
    expect(state.achievements).toEqual({ 'first-fold': 10, 'match-made': 20 });
    // Two distinct games are played, but sora needs three and sumi needs eight; forged themes drop.
    expect(state.unlockedThemes).toEqual(['rice']);
    expect(state.stats).toEqual({ totalPlays: 3, totalSeconds: 12.5, firstPlayedAt: 0 });
  });

  it('recalculates themes from qualifying present progress and keeps valid theme selection', async () => {
    const h = await createHarness();
    const state = h.store.normalizeState({
      version: 1,
      settings: { sound: true, music: true, reducedMotion: 'system', theme: 'sora' },
      games: {
        match: { plays: 1 },
        blocks: { plays: 1 },
        dash: { plays: 1 },
      },
      achievements: { 'first-fold': 1, 'match-made': 2, 'clean-sweep': 3 },
      unlockedThemes: [],
      stats: { totalPlays: 3 },
    });
    expect(state.unlockedThemes).toEqual(['rice', 'sora']);
    expect(state.settings.theme).toBe('sora');
  });

  it('applyUnlocks is a no-op returning the same state when nothing qualifies', async () => {
    const h = await createHarness();
    const base = h.store.makeDefaultState();
    const result = h.store.applyUnlocks(base);
    expect(result.state).toBe(base);
    expect(result.notices).toEqual([]);
  });

  it('applyUnlocks awards achievements once without mutating its input', async () => {
    const h = await createHarness();
    const base = h.store.makeDefaultState();
    const input: ProgressState = {
      ...base,
      games: { match: makeGame({ bestScore: 3000, extra: { completed: 1, cleanClears: 1 } }) },
      stats: { ...base.stats, totalPlays: 1 },
    };
    const { state, notices } = h.store.applyUnlocks(input);
    expect(state).not.toBe(input);
    expect(input.achievements).toEqual({});
    expect(state.achievements).toEqual({
      'first-fold': 1_000_000,
      'match-made': 1_000_000,
      'clean-sweep': 1_000_000,
    });
    expect(notices.map((n) => [n.type, n.id])).toEqual([
      ['achievement', 'first-fold'],
      ['achievement', 'match-made'],
      ['achievement', 'clean-sweep'],
    ]);

    const again = h.store.applyUnlocks(state);
    expect(again.state).toBe(state);
    expect(again.notices).toEqual([]);
  });

  it('applyUnlocks unlocks themes from achievements earned in the same pass', async () => {
    const h = await createHarness();
    const base = h.store.makeDefaultState();
    const input: ProgressState = {
      ...base,
      games: {
        match: makeGame({ extra: { completed: 1 } }),
        blocks: makeGame({ bestScore: 3000, bestLabel: 'Big', lastScore: 3000, extra: { lines: 25, tripleClears: 1 } }),
      },
    };
    const { state, notices } = h.store.applyUnlocks(input);
    expect(state.unlockedThemes).toEqual(['rice', 'matcha']);
    expect(input.unlockedThemes).toEqual(['rice']);
    expect(input.achievements).toEqual({});
    expect(notices.filter((n) => n.type === 'theme')).toEqual([
      { type: 'theme', id: 'matcha', title: 'Matcha unlocked', description: 'Earn four achievements.' },
    ]);
  });
});

describe('extra helpers', () => {
  it('mergeExtra returns a fresh shallow merge without mutating inputs', async () => {
    const h = await createHarness();
    const base = { lines: 4, best: 'A' };
    const patch = { lines: 9, bonus: true };
    const merged = h.store.mergeExtra(base, patch);
    expect(merged).toEqual({ lines: 9, best: 'A', bonus: true });
    expect(merged).not.toBe(base);
    expect(base).toEqual({ lines: 4, best: 'A' });
    expect(patch).toEqual({ lines: 9, bonus: true });
  });

  it('asExtraValue keeps finite numbers, strings and booleans only', async () => {
    const h = await createHarness();
    expect(h.store.asExtraValue(0)).toBe(0);
    expect(h.store.asExtraValue(-3.5)).toBe(-3.5);
    expect(h.store.asExtraValue(Number.NaN)).toBeNull();
    expect(h.store.asExtraValue(Number.POSITIVE_INFINITY)).toBeNull();
    expect(h.store.asExtraValue(Number.NEGATIVE_INFINITY)).toBeNull();
    expect(h.store.asExtraValue('hello')).toBe('hello');
    expect(h.store.asExtraValue('')).toBe('');
    expect(h.store.asExtraValue(true)).toBe(true);
    expect(h.store.asExtraValue(false)).toBe(false);
    expect(h.store.asExtraValue(null)).toBeNull();
    expect(h.store.asExtraValue(undefined)).toBeNull();
    expect(h.store.asExtraValue({ a: 1 })).toBeNull();
    expect(h.store.asExtraValue([1])).toBeNull();
    expect(h.store.asExtraValue(() => 1)).toBeNull();
  });
});

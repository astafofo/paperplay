import { describe, expect, it } from 'vitest';
import {
  ACHIEVEMENTS,
  ACHIEVEMENT_COUNT,
  earnedAchievementCount,
  playedGameCount,
} from './achievements';
import { THEMES, THEME_BY_ID, DEFAULT_THEME_ID } from './themes';
import { makeDefaultState } from './store';
import type { GameProgress, ProgressState } from './types';
import { GAME_IDS, type GameId } from '../games/catalog';

function withGame(state: ProgressState, id: GameId, patch: Partial<GameProgress>): ProgressState {
  const progress: GameProgress = {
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
  return { ...state, games: { ...state.games, [id]: progress } };
}

function withPlays(state: ProgressState, ids: GameId[], plays = 1): ProgressState {
  return ids.reduce((acc, id) => withGame(acc, id, { plays }), state);
}

function withAchievements(state: ProgressState, count: number): ProgressState {
  const achievements: Record<string, number> = {};
  for (let i = 0; i < count; i += 1) achievements[`fake-${i}`] = i + 1;
  return { ...state, achievements };
}

const byId = new Map(ACHIEVEMENTS.map((a) => [a.id, a]));

describe('achievement definitions', () => {
  it('exposes a unique, well-formed catalogue', () => {
    expect(ACHIEVEMENT_COUNT).toBe(ACHIEVEMENTS.length);
    expect(ACHIEVEMENTS.length).toBeGreaterThan(0);
    expect(new Set(ACHIEVEMENTS.map((a) => a.id)).size).toBe(ACHIEVEMENTS.length);
    expect(new Set(ACHIEVEMENTS.map((a) => a.title)).size).toBe(ACHIEVEMENTS.length);
    for (const def of ACHIEVEMENTS) {
      expect(def.id).toMatch(/^[a-z0-9-]+$/);
      expect(def.title.trim().length).toBeGreaterThan(0);
      expect(def.description.trim().length).toBeGreaterThan(0);
      expect(def.field.trim().length).toBeGreaterThan(0);
      expect(typeof def.predicate).toBe('function');
      expect(def.predicate(makeDefaultState())).toBe(false);
    }
  });

  it('covers all eight games in achievement fields', () => {
    const fields = [...new Set(ACHIEVEMENTS.map((a) => a.field))].sort();
    expect(fields).toEqual(
      [
        'Collection',
        'Paper Blocks',
        'Paper Chess',
        'Paper Dash',
        'Paper Flight',
        'Paper Golf',
        'Paper Match',
        'Paper Maze',
        'Paper Stack',
        'Play',
      ].sort(),
    );
  });
});

describe('achievement predicates', () => {
  const cases: Array<{ id: string; apply: (s: ProgressState) => ProgressState }> = [
    { id: 'first-fold', apply: (s) => ({ ...s, stats: { ...s.stats, totalPlays: 1 } }) },
    { id: 'regular', apply: (s) => ({ ...s, stats: { ...s.stats, totalPlays: 10 } }) },
    { id: 'match-made', apply: (s) => withGame(s, 'match', { extra: { completed: 1 } }) },
    { id: 'clean-sweep', apply: (s) => withGame(s, 'match', { extra: { cleanClears: 1 } }) },
    { id: 'paper-sweeper', apply: (s) => withGame(s, 'blocks', { extra: { lines: 25 } }) },
    { id: 'three-in-a-row', apply: (s) => withGame(s, 'blocks', { extra: { tripleClears: 1 } }) },
    { id: 'blocks-3000', apply: (s) => withGame(s, 'blocks', { bestScore: 3000 }) },
    { id: 'valley-runner', apply: (s) => withGame(s, 'dash', { bestScore: 300 }) },
    { id: 'crane-catcher', apply: (s) => withGame(s, 'dash', { extra: { bestCranes: 12 } }) },
    { id: 'sky-bound', apply: (s) => withGame(s, 'flight', { bestScore: 500 }) },
    { id: 'star-gatherer', apply: (s) => withGame(s, 'flight', { extra: { bestStars: 20 } }) },
    { id: 'pathfinder', apply: (s) => withGame(s, 'maze', { extra: { levels: 1 } }) },
    { id: 'deep-garden', apply: (s) => withGame(s, 'maze', { extra: { rounds: 1 } }) },
    { id: 'steady-hands', apply: (s) => withGame(s, 'stack', { extra: { bestHeight: 10 } }) },
    { id: 'tower-of-paper', apply: (s) => withGame(s, 'stack', { extra: { bestHeight: 20 } }) },
    { id: 'checkmate', apply: (s) => withGame(s, 'chess', { extra: { aiWins: 1 } }) },
    { id: 'folding-master', apply: (s) => withGame(s, 'chess', { extra: { sharpWins: 1 } }) },
    { id: 'club-player', apply: (s) => withGame(s, 'chess', { extra: { localGames: 1 } }) },
    { id: 'under-par', apply: (s) => withGame(s, 'golf', { extra: { goodRounds: 1 } }) },
    { id: 'hole-in-one', apply: (s) => withGame(s, 'golf', { extra: { aces: 1 } }) },
    { id: 'full-shelf', apply: (s) => withPlays(s, [...GAME_IDS]) },
    { id: 'long-afternoon', apply: (s) => ({ ...s, stats: { ...s.stats, totalSeconds: 1800 } }) },
    { id: 'curator', apply: (s) => ({ ...s, favorites: ['match', 'blocks'] }) },
  ];

  it('lists a case for every achievement definition', () => {
    expect(cases.map((c) => c.id).sort()).toEqual(ACHIEVEMENTS.map((a) => a.id).sort());
  });

  it.each(cases)('$id unlocks only when its condition is met', ({ id, apply }) => {
    const def = byId.get(id);
    expect(def).toBeDefined();
    const before = makeDefaultState();
    expect(def!.predicate(before)).toBe(false);
    expect(def!.predicate(apply(before))).toBe(true);
  });

  it('treats numeric thresholds as inclusive and rejects malformed extras', () => {
    const base = makeDefaultState();
    const blocks = (score: number) => withGame(base, 'blocks', { bestScore: score });
    expect(byId.get('blocks-3000')!.predicate(blocks(2999))).toBe(false);
    expect(byId.get('blocks-3000')!.predicate(blocks(3000))).toBe(true);

    const dash = (cranes: unknown) =>
      withGame(base, 'dash', { extra: { bestCranes: cranes as number } });
    expect(byId.get('crane-catcher')!.predicate(dash(11))).toBe(false);
    expect(byId.get('crane-catcher')!.predicate(dash(12))).toBe(true);
    expect(byId.get('crane-catcher')!.predicate(dash('12'))).toBe(false);

    const stack = (height: number) => withGame(base, 'stack', { extra: { bestHeight: height } });
    expect(byId.get('tower-of-paper')!.predicate(stack(19))).toBe(false);
    expect(byId.get('tower-of-paper')!.predicate(stack(20))).toBe(true);
  });

  it('applies session and time thresholds at the boundary', () => {
    const base = makeDefaultState();
    expect(byId.get('regular')!.predicate({ ...base, stats: { ...base.stats, totalPlays: 9 } })).toBe(false);
    expect(byId.get('regular')!.predicate({ ...base, stats: { ...base.stats, totalPlays: 10 } })).toBe(true);
    expect(byId.get('long-afternoon')!.predicate({ ...base, stats: { ...base.stats, totalSeconds: 1799 } })).toBe(false);
    expect(byId.get('long-afternoon')!.predicate({ ...base, stats: { ...base.stats, totalSeconds: 1800 } })).toBe(true);
    expect(byId.get('first-fold')!.predicate({ ...base, stats: { ...base.stats, totalPlays: 0 } })).toBe(false);
  });

  it('counts distinct played games, not sessions', () => {
    const seven = GAME_IDS.slice(0, 7);
    const base = makeDefaultState();
    expect(playedGameCount(base)).toBe(0);
    expect(playedGameCount(withPlays(base, seven, 50))).toBe(7);
    expect(byId.get('full-shelf')!.predicate(withPlays(base, seven, 50))).toBe(false);
    expect(playedGameCount(withPlays(base, [...GAME_IDS]))).toBe(8);
    expect(byId.get('full-shelf')!.predicate(withPlays(base, [...GAME_IDS]))).toBe(true);
  });

  it('ignores game records with zero plays and missing games', () => {
    const base = makeDefaultState();
    const unplayed = withPlays(base, [...GAME_IDS], 0);
    expect(playedGameCount(unplayed)).toBe(0);
    expect(byId.get('full-shelf')!.predicate(unplayed)).toBe(false);
    expect(byId.get('curator')!.predicate(withPlays(base, ['match']))).toBe(false);
    expect(
      byId.get('curator')!.predicate({ ...base, favorites: ['match', 'blocks'] }),
    ).toBe(true);
  });

  it('counts earned achievements through the exported helper', () => {
    const base = makeDefaultState();
    expect(earnedAchievementCount(base)).toBe(0);
    expect(earnedAchievementCount(withAchievements(base, 4))).toBe(4);
    expect(earnedAchievementCount({ ...base, achievements: { 'first-fold': 123 } })).toBe(1);
  });
});

describe('theme definitions and predicates', () => {
  it('defines unique, well-formed themes keyed by id', () => {
    expect(DEFAULT_THEME_ID).toBe('rice');
    expect(THEMES.length).toBeGreaterThan(1);
    expect(new Set(THEMES.map((t) => t.id)).size).toBe(THEMES.length);
    expect(THEMES[0].id).toBe(DEFAULT_THEME_ID);
    for (const theme of THEMES) {
      expect(THEME_BY_ID[theme.id]).toBe(theme);
      expect(theme.name.trim().length).toBeGreaterThan(0);
      expect(theme.blurb.trim().length).toBeGreaterThan(0);
      expect(theme.howTo.trim().length).toBeGreaterThan(0);
      expect(theme.swatches).toHaveLength(3);
      for (const swatch of theme.swatches) expect(swatch).toMatch(/^#[0-9A-Fa-f]{6}$/);
    }
  });

  it('keeps every non-default theme locked on a fresh state', () => {
    const state = makeDefaultState();
    expect(THEME_BY_ID.rice.predicate(state)).toBe(true);
    for (const theme of THEMES.filter((t) => t.id !== DEFAULT_THEME_ID)) {
      expect(theme.predicate(state)).toBe(false);
    }
  });

  it('unlocks sora after three distinct games are played', () => {
    const base = makeDefaultState();
    expect(THEME_BY_ID.sora.predicate(withPlays(base, ['match', 'blocks']))).toBe(false);
    expect(THEME_BY_ID.sora.predicate(withPlays(base, ['match', 'blocks'], 5))).toBe(false);
    expect(THEME_BY_ID.sora.predicate(withPlays(base, ['match', 'blocks', 'dash']))).toBe(true);
  });

  it('unlocks matcha, sakura and honey at achievement thresholds', () => {
    const base = makeDefaultState();
    for (const [id, threshold] of [
      ['matcha', 4],
      ['sakura', 8],
      ['honey', 12],
    ] as const) {
      expect(THEME_BY_ID[id].predicate(withAchievements(base, threshold - 1))).toBe(false);
      expect(THEME_BY_ID[id].predicate(withAchievements(base, threshold))).toBe(true);
    }
  });

  it('unlocks sumi only when every game has been played', () => {
    const base = makeDefaultState();
    const seven = withPlays(base, GAME_IDS.slice(0, 7), 25);
    expect(THEME_BY_ID.sumi.predicate(seven)).toBe(false);
    expect(THEME_BY_ID.sumi.predicate(withPlays(base, [...GAME_IDS]))).toBe(true);
  });
});

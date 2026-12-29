import { describe, expect, it } from 'vitest';
import {
  MATCH_DIFFICULTIES,
  MATCH_DIFFICULTY_ORDER,
  cardsMatch,
  createDeck,
  ratingMessage,
  scoreMatch,
  shuffle,
  type MatchCard,
  type MatchDifficulty,
  type MatchRating,
} from './logic';
import { ANIMALS } from './AnimalArt';
import { mulberry32 } from '../types';

describe('match difficulty configuration', () => {
  it('defines three ordered difficulties whose grids match their pair counts', () => {
    expect(MATCH_DIFFICULTY_ORDER).toEqual(['cozy', 'classic', 'cabinet']);
    for (const id of MATCH_DIFFICULTY_ORDER) {
      const cfg = MATCH_DIFFICULTIES[id];
      expect(cfg.id).toBe(id);
      expect(cfg.cols * cfg.rows).toBe(cfg.pairs * 2);
      expect(cfg.pairs).toBeLessThanOrEqual(ANIMALS.length);
      expect(cfg.label.length).toBeGreaterThan(0);
      expect(cfg.hint).toContain(`${cfg.pairs} pairs`);
    }
  });
});

describe('shuffle', () => {
  it('returns a new permutation without mutating the input', () => {
    const input = [1, 2, 3, 4, 5, 6, 7, 8];
    const out = shuffle(input, mulberry32(7));
    expect(out).not.toBe(input);
    expect(input).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    expect([...out].sort((a, b) => a - b)).toEqual(input);
  });

  it('is deterministic for a seeded RNG', () => {
    const items = Array.from({ length: 20 }, (_, i) => i);
    const a = shuffle(items, mulberry32(1234));
    const b = shuffle(items, mulberry32(1234));
    expect(a).toEqual(b);
    const c = shuffle(items, mulberry32(1235));
    expect(c).not.toEqual(a);
  });

  it('honours boundary RNG values', () => {
    // Every roll picks index 0: element 1 bubbles to the end.
    expect(shuffle([1, 2, 3, 4], () => 0)).toEqual([2, 3, 4, 1]);
    // Every roll picks the current index: order is unchanged.
    expect(shuffle([1, 2, 3, 4], () => 0.999999)).toEqual([1, 2, 3, 4]);
    expect(shuffle([], () => 0.5)).toEqual([]);
    expect(shuffle([9], () => 0.5)).toEqual([9]);
  });
});

describe('createDeck', () => {
  it.each(MATCH_DIFFICULTY_ORDER)('builds a valid %s deck', (difficulty) => {
    const cfg = MATCH_DIFFICULTIES[difficulty];
    const deck = createDeck(difficulty, mulberry32(99));
    expect(deck).toHaveLength(cfg.pairs * 2);
    expect(new Set(deck.map((c) => c.uid)).size).toBe(deck.length);
    expect(new Set(deck.map((c) => c.animal)).size).toBe(cfg.pairs);
    expect(deck.every((c) => c.matched === false)).toBe(true);

    const validIds = new Set(ANIMALS.map((a) => a.id));
    const counts = new Map<string, number>();
    for (const card of deck) {
      expect(validIds.has(card.animal)).toBe(true);
      counts.set(card.animal, (counts.get(card.animal) ?? 0) + 1);
      expect(card.uid).toMatch(new RegExp(`^${card.animal}-\\d+-[ab]$`));
    }
    for (const count of counts.values()) expect(count).toBe(2);
  });

  it('gives each pair distinct a/b uids', () => {
    const deck = createDeck('classic', mulberry32(5));
    const byAnimal = new Map<string, MatchCard[]>();
    for (const card of deck) {
      const list = byAnimal.get(card.animal) ?? [];
      list.push(card);
      byAnimal.set(card.animal, list);
    }
    for (const pair of byAnimal.values()) {
      expect(pair).toHaveLength(2);
      expect(pair[0].uid).not.toBe(pair[1].uid);
      expect(pair[0].uid.endsWith('-a')).not.toBe(pair[1].uid.endsWith('-a'));
    }
  });

  it('is deterministic with a seeded RNG and varies with the seed', () => {
    const make = (seed: number) => createDeck('cabinet', mulberry32(seed));
    expect(make(42)).toEqual(make(42));
    expect(make(42).map((c) => c.uid)).not.toEqual(make(43).map((c) => c.uid));
  });

  it('uses RNG values in [0, 1) without leaving gaps at the top', () => {
    const deck = createDeck('cozy', () => 0.999999);
    expect(deck).toHaveLength(12);
    expect(new Set(deck.map((c) => c.uid)).size).toBe(12);
  });
});

describe('cardsMatch', () => {
  const card = (animal: MatchCard['animal'], uid: string): MatchCard => ({ animal, uid, matched: false });

  it('matches two different cards showing the same animal', () => {
    expect(cardsMatch(card('fox', 'fox-0-a'), card('fox', 'fox-0-b'))).toBe(true);
  });

  it('rejects different animals and missing cards', () => {
    expect(cardsMatch(card('fox', 'fox-0-a'), card('crane', 'crane-1-a'))).toBe(false);
    expect(cardsMatch(card('fox', 'fox-0-a'), undefined)).toBe(false);
    expect(cardsMatch(undefined, card('fox', 'fox-0-a'))).toBe(false);
    expect(cardsMatch(undefined, undefined)).toBe(false);
  });
});

describe('scoreMatch', () => {
  it('awards an S and a perfect timing factor for a flawless par-pace clear', () => {
    const result = scoreMatch(8, 8, 56);
    expect(result.rating).toBe('S');
    expect(result.efficiency).toBe(1);
    expect(result.timeFactor).toBe(1);
    expect(result.score).toBe(950);
  });

  it('gates the S rating on the time cutoff', () => {
    // 4 pairs → par 28s, S cutoff 32.2s.
    const justInTime = scoreMatch(4, 4, 32);
    expect(justInTime.rating).toBe('S');
    expect(justInTime.score).toBe(500);

    const justLate = scoreMatch(4, 4, 33);
    expect(justLate.rating).toBe('A');
    expect(justLate.timeFactor).toBeCloseTo(28 / 33, 5);
    expect(justLate.score).toBe(409);
  });

  it('floors the time factor at 0.62 for slow clears', () => {
    const result = scoreMatch(8, 8, 10000);
    expect(result.efficiency).toBe(1);
    expect(result.timeFactor).toBe(0.62);
    expect(result.rating).toBe('A');
    expect(result.score).toBe(566);
  });

  it('applies efficiency rating bands at 0.68, 0.5 and 0.33', () => {
    // 2/3 efficiency clears the S efficiency bar but misses the S time cutoff by slow play.
    const twoThirds = scoreMatch(8, 12, 56);
    expect(twoThirds.efficiency).toBeCloseTo(2 / 3, 6);
    expect(twoThirds.rating).toBe('A');
    expect(twoThirds.score).toBe(710);

    const half = scoreMatch(8, 16, 56);
    expect(half.efficiency).toBe(0.5);
    expect(half.rating).toBe('A');
    expect(half.score).toBe(630);

    const belowHalf = scoreMatch(8, 17, 56);
    expect(belowHalf.rating).toBe('B');
    expect(belowHalf.score).toBe(546);

    const oneThird = scoreMatch(10, 30, 70);
    expect(oneThird.efficiency).toBeCloseTo(1 / 3, 6);
    expect(oneThird.rating).toBe('B');
    expect(oneThird.score).toBe(600);

    const belowThird = scoreMatch(10, 31, 70);
    expect(belowThird.rating).toBe('C');
    expect(belowThird.score).toBe(594);

    expect(scoreMatch(8, 25, 56).rating).toBe('C');
  });

  it('clamps moves, seconds and efficiency safely', () => {
    // Fewer moves than pairs is impossible in play; moves are floored at pairs.
    const fewerMoves = scoreMatch(8, 2, 56);
    expect(fewerMoves.efficiency).toBe(1);
    expect(fewerMoves.rating).toBe('S');
    expect(fewerMoves.score).toBe(950);

    // Zero / negative inputs fall back to safe denominators.
    expect(scoreMatch(8, 0, 0)).toEqual(scoreMatch(8, 8, 56));
    expect(scoreMatch(8, 8, -5)).toEqual(scoreMatch(8, 8, 56));
    expect(scoreMatch(8, -4, 100)).toEqual(scoreMatch(8, 8, 100));

    const empty = scoreMatch(0, 0, 0);
    expect(empty.efficiency).toBe(0);
    expect(empty.rating).toBe('C');
    expect(empty.score).toBe(0);
  });

  it('never exceeds an efficiency of 1 or a time factor of 1', () => {
    const result = scoreMatch(6, 6, 0.01);
    expect(result.efficiency).toBeLessThanOrEqual(1);
    expect(result.timeFactor).toBeLessThanOrEqual(1);
    expect(result.timeFactor).toBeGreaterThanOrEqual(0.62);
  });
});

describe('ratingMessage', () => {
  it('returns a distinct non-empty message for every rating', () => {
    const ratings: MatchRating[] = ['S', 'A', 'B', 'C'];
    const messages = ratings.map((r) => ratingMessage(r));
    for (const msg of messages) {
      expect(msg.title.trim().length).toBeGreaterThan(0);
      expect(msg.line.trim().length).toBeGreaterThan(0);
    }
    expect(new Set(messages.map((m) => m.title)).size).toBe(4);
    expect(new Set(messages.map((m) => m.line)).size).toBe(4);
    expect(ratingMessage('S').title).toBe('Clean sweep.');
    expect(ratingMessage('A').title).toBe('Nicely paired.');
    expect(ratingMessage('B').title).toBe('Folded together.');
    expect(ratingMessage('C').title).toBe('All paired up.');
  });

  it('falls back to the default message for an unexpected rating', () => {
    const fallback = ratingMessage('Z' as MatchRating);
    expect(fallback).toEqual(ratingMessage('C'));
  });
});

describe('type coverage', () => {
  it('keeps the union of difficulties in sync with the order list', () => {
    const keys = Object.keys(MATCH_DIFFICULTIES) as MatchDifficulty[];
    expect(keys.sort()).toEqual([...MATCH_DIFFICULTY_ORDER].sort());
  });
});

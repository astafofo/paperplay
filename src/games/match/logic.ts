import { ANIMALS, type AnimalId } from './AnimalArt';

export type MatchDifficulty = 'cozy' | 'classic' | 'cabinet';
export type MatchRating = 'S' | 'A' | 'B' | 'C';

export interface MatchDifficultyConfig {
  id: MatchDifficulty;
  label: string;
  hint: string;
  pairs: number;
  cols: number;
  rows: number;
}

export const MATCH_DIFFICULTIES: Record<MatchDifficulty, MatchDifficultyConfig> = {
  cozy: { id: 'cozy', label: 'Cozy', hint: '6 pairs · 4 × 3', pairs: 6, cols: 4, rows: 3 },
  classic: { id: 'classic', label: 'Classic', hint: '8 pairs · 4 × 4', pairs: 8, cols: 4, rows: 4 },
  cabinet: { id: 'cabinet', label: 'Cabinet', hint: '12 pairs · 6 × 4', pairs: 12, cols: 6, rows: 4 },
};

export const MATCH_DIFFICULTY_ORDER: MatchDifficulty[] = ['cozy', 'classic', 'cabinet'];

export interface MatchCard {
  uid: string;
  animal: AnimalId;
  matched: boolean;
}

export interface MatchScore {
  score: number;
  rating: MatchRating;
  efficiency: number;
  timeFactor: number;
}

export function shuffle<T>(items: T[], rng: () => number = Math.random): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** Builds a shuffled deck with one pair per chosen animal. */
export function createDeck(difficulty: MatchDifficulty, rng: () => number = Math.random): MatchCard[] {
  const config = MATCH_DIFFICULTIES[difficulty];
  const pool = shuffle(
    ANIMALS.map((a) => a.id),
    rng,
  ).slice(0, config.pairs);
  const cards: MatchCard[] = [];
  pool.forEach((animal, index) => {
    cards.push({ uid: `${animal}-${index}-a`, animal, matched: false });
    cards.push({ uid: `${animal}-${index}-b`, animal, matched: false });
  });
  return shuffle(cards, rng);
}

export function cardsMatch(a: MatchCard | undefined, b: MatchCard | undefined): boolean {
  return Boolean(a && b && a.animal === b.animal);
}

/**
 * Rates a cleared table. Efficiency (pairs / moves) drives the stamp; pace folds
 * into the numeric score so faster clears rank higher on the personal best.
 */
export function scoreMatch(pairs: number, moves: number, seconds: number): MatchScore {
  const safeMoves = Math.max(moves, pairs, 1);
  const safeSeconds = Math.max(seconds, 1);
  const efficiency = Math.min(1, pairs / safeMoves);
  const parSeconds = pairs * 7;
  const timeFactor = Math.min(1, Math.max(0.62, parSeconds / safeSeconds));

  let rating: MatchRating;
  if (efficiency >= 0.68 && safeSeconds <= parSeconds * 1.15) rating = 'S';
  else if (efficiency >= 0.5) rating = 'A';
  else if (efficiency >= 0.33) rating = 'B';
  else rating = 'C';

  const bonus = rating === 'S' ? 150 : rating === 'A' ? 70 : 0;
  const score = Math.round(pairs * 100 * (0.4 + 0.6 * efficiency) * timeFactor + bonus);
  return { score, rating, efficiency, timeFactor };
}

export function ratingMessage(rating: MatchRating): { title: string; line: string } {
  switch (rating) {
    case 'S':
      return { title: 'Clean sweep.', line: 'Every pair found almost on instinct. A rare, tidy table.' };
    case 'A':
      return { title: 'Nicely paired.', line: 'A sharp eye and a steady hand. The menagerie behaved.' };
    case 'B':
      return { title: 'Folded together.', line: 'The table is clear. A little more patience will earn a finer stamp.' };
    default:
      return { title: 'All paired up.', line: 'Every animal found its twin in the end. That is what counts.' };
  }
}

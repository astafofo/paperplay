import type { AchievementDef, ProgressState } from './types';
import { GAME_IDS, type GameId } from '../games/catalog';

function game(state: ProgressState, id: GameId) {
  return state.games[id];
}

function extra(state: ProgressState, id: GameId, key: string): number {
  const value = game(state, id)?.extra[key];
  return typeof value === 'number' ? value : 0;
}

function playedDistinct(state: ProgressState): number {
  return GAME_IDS.filter((id) => (state.games[id]?.plays ?? 0) > 0).length;
}

function achievementCount(state: ProgressState): number {
  return Object.keys(state.achievements).length;
}

export const ACHIEVEMENTS: AchievementDef[] = [
  {
    id: 'first-fold',
    title: 'First Fold',
    description: 'Begin any game on the table.',
    field: 'Play',
    predicate: (s) => s.stats.totalPlays >= 1,
  },
  {
    id: 'regular',
    title: 'Settling In',
    description: 'Play ten sessions across the collection.',
    field: 'Play',
    predicate: (s) => s.stats.totalPlays >= 10,
  },
  {
    id: 'match-made',
    title: 'Match Made',
    description: 'Clear a full table in Paper Match.',
    field: 'Paper Match',
    predicate: (s) => extra(s, 'match', 'completed') >= 1,
  },
  {
    id: 'clean-sweep',
    title: 'Clean Sweep',
    description: 'Finish a Paper Match table with two misses or fewer.',
    field: 'Paper Match',
    predicate: (s) => extra(s, 'match', 'cleanClears') >= 1,
  },
  {
    id: 'paper-sweeper',
    title: 'Paper Sweeper',
    description: 'Sweep 25 lines in Paper Blocks.',
    field: 'Paper Blocks',
    predicate: (s) => extra(s, 'blocks', 'lines') >= 25,
  },
  {
    id: 'three-in-a-row',
    title: 'Three at Once',
    description: 'Clear three lines with a single Paper Blocks placement.',
    field: 'Paper Blocks',
    predicate: (s) => extra(s, 'blocks', 'tripleClears') >= 1,
  },
  {
    id: 'blocks-3000',
    title: 'Five Figures Folded',
    description: 'Score 3,000 points in a Paper Blocks round.',
    field: 'Paper Blocks',
    predicate: (s) => (game(s, 'blocks')?.bestScore ?? 0) >= 3000,
  },
  {
    id: 'valley-runner',
    title: 'Valley Runner',
    description: 'Carry the fox 300 metres through Paper Dash.',
    field: 'Paper Dash',
    predicate: (s) => (game(s, 'dash')?.bestScore ?? 0) >= 300,
  },
  {
    id: 'crane-catcher',
    title: 'Crane Catcher',
    description: 'Gather 12 paper cranes in a single Paper Dash run.',
    field: 'Paper Dash',
    predicate: (s) => extra(s, 'dash', 'bestCranes') >= 12,
  },
  {
    id: 'sky-bound',
    title: 'Sky Bound',
    description: 'Reach 500 points in Paper Flight.',
    field: 'Paper Flight',
    predicate: (s) => (game(s, 'flight')?.bestScore ?? 0) >= 500,
  },
  {
    id: 'star-gatherer',
    title: 'Star Gatherer',
    description: 'Catch 20 stars in one Paper Flight journey.',
    field: 'Paper Flight',
    predicate: (s) => extra(s, 'flight', 'bestStars') >= 20,
  },
  {
    id: 'pathfinder',
    title: 'Pathfinder',
    description: 'Complete your first Paper Maze garden.',
    field: 'Paper Maze',
    predicate: (s) => extra(s, 'maze', 'levels') >= 1,
  },
  {
    id: 'deep-garden',
    title: 'Deep Garden',
    description: 'Finish all three gardens in a Paper Maze round.',
    field: 'Paper Maze',
    predicate: (s) => extra(s, 'maze', 'rounds') >= 1,
  },
  {
    id: 'steady-hands',
    title: 'Steady Hands',
    description: 'Stack ten pieces in Paper Stack.',
    field: 'Paper Stack',
    predicate: (s) => extra(s, 'stack', 'bestHeight') >= 10,
  },
  {
    id: 'tower-of-paper',
    title: 'Tower of Paper',
    description: 'Stack twenty pieces in Paper Stack.',
    field: 'Paper Stack',
    predicate: (s) => extra(s, 'stack', 'bestHeight') >= 20,
  },
  {
    id: 'checkmate',
    title: 'Checkmate',
    description: 'Defeat the folded computer in Paper Chess.',
    field: 'Paper Chess',
    predicate: (s) => extra(s, 'chess', 'aiWins') >= 1,
  },
  {
    id: 'folding-master',
    title: 'Folding Master',
    description: 'Defeat the Sharp computer in Paper Chess.',
    field: 'Paper Chess',
    predicate: (s) => extra(s, 'chess', 'sharpWins') >= 1,
  },
  {
    id: 'club-player',
    title: 'Two Chairs',
    description: 'Finish a local two-player game of Paper Chess.',
    field: 'Paper Chess',
    predicate: (s) => extra(s, 'chess', 'localGames') >= 1,
  },
  {
    id: 'under-par',
    title: 'Under Par',
    description: 'Finish a Paper Golf round at even par or better.',
    field: 'Paper Golf',
    predicate: (s) => extra(s, 'golf', 'goodRounds') >= 1,
  },
  {
    id: 'hole-in-one',
    title: 'Straight In',
    description: 'Score a hole-in-one in Paper Golf.',
    field: 'Paper Golf',
    predicate: (s) => extra(s, 'golf', 'aces') >= 1,
  },
  {
    id: 'full-shelf',
    title: 'The Whole Shelf',
    description: 'Play all eight games at least once.',
    field: 'Collection',
    predicate: (s) => playedDistinct(s) >= GAME_IDS.length,
  },
  {
    id: 'long-afternoon',
    title: 'A Long Afternoon',
    description: 'Spend thirty minutes at the table.',
    field: 'Collection',
    predicate: (s) => s.stats.totalSeconds >= 1800,
  },
  {
    id: 'curator',
    title: 'Curator',
    description: 'Keep two favourites on your shelf.',
    field: 'Collection',
    predicate: (s) => s.favorites.length >= 2,
  },
];

export const ACHIEVEMENT_COUNT = ACHIEVEMENTS.length;
export const playedGameCount = playedDistinct;
export const earnedAchievementCount = achievementCount;

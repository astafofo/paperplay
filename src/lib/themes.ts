import type { ThemeDef } from './types';
import { GAME_IDS } from '../games/catalog';
import { earnedAchievementCount, playedGameCount } from './achievements';

export const THEMES: ThemeDef[] = [
  {
    id: 'rice',
    name: 'Rice Paper',
    blurb: 'Warm ivory stock, the original sheet.',
    swatches: ['#F5EFE4', '#ED806D', '#292724'],
    howTo: 'Always on the table.',
    predicate: () => true,
  },
  {
    id: 'sora',
    name: 'Sora Blue',
    blurb: 'Cool morning stock with a blue cast.',
    swatches: ['#EAF0F4', '#8CAAC8', '#26303A'],
    howTo: 'Play three different games.',
    predicate: (s) => playedGameCount(s) >= 3,
  },
  {
    id: 'matcha',
    name: 'Matcha',
    blurb: 'Soft garden green on pale cellophane.',
    swatches: ['#EDF0E4', '#8FAF98', '#27302A'],
    howTo: 'Earn four achievements.',
    predicate: (s) => earnedAchievementCount(s) >= 4,
  },
  {
    id: 'sakura',
    name: 'Sakura',
    blurb: 'A blush of petal pink in the stock.',
    swatches: ['#F7EBE5', '#ED806D', '#3A2926'],
    howTo: 'Earn eight achievements.',
    predicate: (s) => earnedAchievementCount(s) >= 8,
  },
  {
    id: 'honey',
    name: 'Honey',
    blurb: 'Sun-warmed cream with gilded shadows.',
    swatches: ['#F6EEDB', '#EBCB77', '#332B1D'],
    howTo: 'Earn twelve achievements.',
    predicate: (s) => earnedAchievementCount(s) >= 12,
  },
  {
    id: 'sumi',
    name: 'Sumi Ink',
    blurb: 'Night paper and pale ink for late sessions.',
    swatches: ['#252320', '#EBCB77', '#F4EEE2'],
    howTo: 'Play all eight games.',
    predicate: (s) => playedGameCount(s) >= GAME_IDS.length,
  },
];

export const THEME_BY_ID: Record<string, ThemeDef> = Object.fromEntries(
  THEMES.map((t) => [t.id, t]),
);

export const DEFAULT_THEME_ID = 'rice';

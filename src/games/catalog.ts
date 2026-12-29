export const GAME_IDS = [
  'match',
  'blocks',
  'dash',
  'flight',
  'maze',
  'stack',
  'chess',
  'golf',
] as const;

export type GameId = (typeof GAME_IDS)[number];
export type GameCategory = 'Puzzle' | 'Arcade' | 'Strategy';
export type AccentName = 'coral' | 'sky' | 'sage' | 'honey' | 'ink';

export interface CatalogGame {
  id: GameId;
  plate: string;
  title: string;
  tagline: string;
  description: string;
  category: GameCategory;
  accent: AccentName;
  duration: string;
  players: string;
  controls: { keyboard: string; touch: string };
  instructions: string[];
  featured?: boolean;
}

export const GAME_CATALOG: CatalogGame[] = [
  {
    id: 'match',
    plate: '01',
    title: 'Paper Match',
    tagline: 'A folded zoo, face down.',
    description:
      'Turn over hand-folded animals and reunite every pair before the table gets the better of you.',
    category: 'Puzzle',
    accent: 'coral',
    duration: '2–5 min',
    players: '1 player',
    controls: { keyboard: 'Tab to a card, Enter to flip', touch: 'Tap a card to flip' },
    instructions: [
      'Flip two cards to find a matching pair of folded animals.',
      'Matches stay face up; a miss turns both cards back over.',
      'Clear the table in as few moves as you can — clean runs earn a better stamp.',
    ],
    featured: true,
  },
  {
    id: 'blocks',
    plate: '02',
    title: 'Paper Blocks',
    tagline: 'Fit the pieces. Sweep the sheet.',
    description:
      'Lay cut-paper polyominoes onto graph paper and sweep full rows or columns for chain reactions.',
    category: 'Puzzle',
    accent: 'sky',
    duration: '5–15 min',
    players: '1 player',
    controls: { keyboard: 'Arrows to move, Enter to place, Tab to pick a piece', touch: 'Drag a piece, or tap a piece then a square' },
    instructions: [
      'Choose one of three cut-paper pieces from the tray.',
      'Place it on the 8×8 sheet. Pieces may not overlap or hang off the edge.',
      'Complete full rows or columns to sweep them clean. The round ends when none of the tray pieces fit.',
    ],
  },
  {
    id: 'dash',
    plate: '03',
    title: 'Paper Dash',
    tagline: 'One fox. A valley of creases. Run.',
    description:
      'Leap across a dusk valley of folded ridges, gather paper cranes and tuck under banners as the pace builds.',
    category: 'Arcade',
    accent: 'coral',
    duration: '1–3 min',
    players: '1 player',
    controls: { keyboard: 'Space / ↑ jump (twice mid-air), ↓ tuck', touch: 'Tap the stage to jump, or use Jump / Tuck' },
    instructions: [
      'Jump over paper rocks and stumps. Jump again in mid-air for a double fold.',
      'Tuck low to slip under hanging washi banners.',
      'Gather floating cranes for bonus points. The valley quickens as you run.',
    ],
  },
  {
    id: 'flight',
    plate: '04',
    title: 'Paper Flight',
    tagline: 'Cast off. Catch the wind.',
    description:
      'Steer a folded dart through cut-paper clouds and drifting islands. Gather stars, thread the gaps, stay aloft as the sky narrows.',
    category: 'Arcade',
    accent: 'sky',
    duration: '1–4 min',
    players: '1 player',
    controls: { keyboard: 'Arrows / WASD to steer', touch: 'Drag anywhere on the sky to guide the plane' },
    instructions: [
      'Guide the plane with the arrow keys, or drag on the sky.',
      'Collect honey stars and slip through gaps in clouds and floating islands.',
      'The plane sinks when you let go and the sky quickens with distance. One touch folds the flight.',
    ],
  },
  {
    id: 'maze',
    plate: '05',
    title: 'Paper Maze',
    tagline: 'A quiet labyrinth of creased walls.',
    description:
      'Find your way through procedurally folded gardens, collecting honey stars and reaching the coral gate across three ever-larger maps.',
    category: 'Puzzle',
    accent: 'sage',
    duration: '2–8 min',
    players: '1 player',
    controls: { keyboard: 'Arrow keys / WASD to walk', touch: 'Swipe the map or use the on-screen pad' },
    instructions: [
      'Walk from the sage marker to the coral gate.',
      'Gather honey stars for bonus points and move briskly for a better time bonus.',
      'Three gardens make a round — each one grows a little larger.',
    ],
  },
  {
    id: 'stack',
    plate: '06',
    title: 'Paper Stack',
    tagline: 'Build it high. Let it lean.',
    description:
      'Guide paper parcels, books and envelopes down from a swaying crane. Land them cleanly, keep the tower balanced, and see how high it stands before it folds.',
    category: 'Arcade',
    accent: 'honey',
    duration: '1–4 min',
    players: '1 player',
    controls: { keyboard: '← → / A D to sway, Space to drop', touch: 'Hold the sway pads, tap Drop to release' },
    instructions: [
      'Sway the hanging piece above the stack with ← → or the on-screen pads.',
      'Release with Space / Drop. Heavier books land harder than light envelopes.',
      'Every landed piece raises the score. If the tower topples, the round ends.',
    ],
  },
  {
    id: 'chess',
    plate: '07',
    title: 'Paper Chess',
    tagline: 'An old game, newly creased.',
    description:
      'Play full-rules chess with an origami army — two players around one board, or the folded computer at three strengths.',
    category: 'Strategy',
    accent: 'ink',
    duration: '10–25 min',
    players: '1–2 players',
    controls: { keyboard: 'Arrows move the cursor, Enter selects and moves', touch: 'Tap a piece, then tap a marked square' },
    instructions: [
      'White moves first. Select a piece to see every legal square.',
      'Castling, en passant, promotion and all draw rules are observed.',
      'Play a friend locally, or face the computer on Gentle, Steady or Sharp.',
    ],
  },
  {
    id: 'golf',
    plate: '08',
    title: 'Paper Golf',
    tagline: 'Six little courses on one big sheet.',
    description:
      'Flick a paper golf ball around hand-built tabletop holes of tracing-paper greens, folded walls, sandpaper traps and paper ponds.',
    category: 'Strategy',
    accent: 'sage',
    duration: '4–8 min',
    players: '1 player',
    controls: { keyboard: '← → aim, hold Space to charge, release to putt', touch: 'Drag back from the ball to aim, release to putt' },
    instructions: [
      'Drag away from the ball to set aim and power, then let go to putt.',
      'Bounce off folded walls, steer clear of paper ponds, and expect sandpaper to slow you down.',
      'Sink the ball in as few strokes as you can across six handcrafted holes.',
    ],
  },
];

export const GAME_BY_ID: Record<GameId, CatalogGame> = Object.fromEntries(
  GAME_CATALOG.map((g) => [g.id, g]),
) as Record<GameId, CatalogGame>;

export function isGameId(value: unknown): value is GameId {
  return typeof value === 'string' && (GAME_IDS as readonly string[]).includes(value);
}

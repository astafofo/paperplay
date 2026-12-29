import { lazy, type ComponentType, type LazyExoticComponent } from 'react';
import type { GameId } from './catalog';
import type { GameProps } from './types';

/** Every game is a lazily loaded independent chunk. */
export const GAME_COMPONENTS: Record<GameId, LazyExoticComponent<ComponentType<GameProps>>> = {
  match: lazy(() => import('./match/MatchGame')),
  blocks: lazy(() => import('./blocks/BlocksGame')),
  dash: lazy(() => import('./dash/DashGame')),
  flight: lazy(() => import('./flight/FlightGame')),
  maze: lazy(() => import('./maze/MazeGame')),
  stack: lazy(() => import('./stack/StackGame')),
  chess: lazy(() => import('./chess/ChessGame')),
  golf: lazy(() => import('./golf/GolfGame')),
};

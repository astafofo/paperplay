import { mulberry32 } from '../types';

export type MazeDifficulty = 'gentle' | 'classic' | 'twisty';

export interface MazeDifficultyConfig {
  id: MazeDifficulty;
  label: string;
  hint: string;
  baseCols: number;
  baseRows: number;
  stars: number;
}

export const MAZE_DIFFICULTIES: Record<MazeDifficulty, MazeDifficultyConfig> = {
  gentle: { id: 'gentle', label: 'Gentle', hint: '7×7 walls · three stars · a quiet stroll', baseCols: 7, baseRows: 7, stars: 3 },
  classic: { id: 'classic', label: 'Classic', hint: '10×9 walls · four stars · a proper wander', baseCols: 10, baseRows: 9, stars: 4 },
  twisty: { id: 'twisty', label: 'Twisty', hint: '13×11 walls · five stars · bring patience', baseCols: 13, baseRows: 11, stars: 5 },
};

export const MAZE_DIFFICULTY_ORDER: MazeDifficulty[] = ['gentle', 'classic', 'twisty'];
export const GARDENS_PER_ROUND = 3;

export interface MazeData {
  cols: number;
  rows: number;
  width: number;
  height: number;
  /** 1 = creased wall, 0 = open floor. Row-major, length width * height. */
  grid: Uint8Array;
  /** Grid coordinates packed as y * width + x. */
  start: number;
  exit: number;
  stars: number[];
  /** Shortest path length from start to exit, measured in grid steps. */
  solutionSteps: number;
}

/** Each garden in a round grows one cell wider and taller. */
export function mazeSize(difficulty: MazeDifficulty, gardenIndex: number): { cols: number; rows: number; stars: number } {
  const cfg = MAZE_DIFFICULTIES[difficulty];
  const grow = Math.max(0, Math.min(gardenIndex, GARDENS_PER_ROUND - 1));
  return { cols: cfg.baseCols + grow, rows: cfg.baseRows + grow, stars: cfg.stars };
}

export function isOpen(maze: MazeData, gx: number, gy: number): boolean {
  if (gx < 0 || gy < 0 || gx >= maze.width || gy >= maze.height) return false;
  return maze.grid[gy * maze.width + gx] === 0;
}

/** Breadth-first shortest path between two open grid cells; -1 when unreachable. */
export function gridDistance(maze: MazeData, from: number, to: number): number {
  const { width, height, grid } = maze;
  if (from === to) return 0;
  const dist = new Int32Array(width * height).fill(-1);
  const queue = new Int32Array(width * height);
  let head = 0;
  let tail = 0;
  dist[from] = 0;
  queue[tail] = from;
  tail += 1;
  const dirs = [1, -1, width, -width];
  while (head < tail) {
    const cur = queue[head];
    head += 1;
    const cx = cur % width;
    for (const d of dirs) {
      const next = cur + d;
      if (next < 0 || next >= width * height) continue;
      if (d === 1 && cx === width - 1) continue;
      if (d === -1 && cx === 0) continue;
      if (grid[next] === 1 || dist[next] !== -1) continue;
      dist[next] = dist[cur] + 1;
      if (next === to) return dist[next];
      queue[tail] = next;
      tail += 1;
    }
  }
  void height;
  return -1;
}

/**
 * Carves a perfect maze with a seeded recursive-backtracker, then seeds stars
 * in dead ends so every garden has optional detours worth taking.
 */
export function generateMaze(seed: number, cols: number, rows: number, starCount: number): MazeData {
  const rng = mulberry32(seed >>> 0);
  const width = cols * 2 + 1;
  const height = rows * 2 + 1;
  const grid = new Uint8Array(width * height).fill(1);

  const visited = new Uint8Array(cols * rows);
  const stackX = new Int32Array(cols * rows);
  const stackY = new Int32Array(cols * rows);
  let top = 0;

  let cx = Math.floor(rng() * cols);
  let cy = Math.floor(rng() * rows);
  visited[cy * cols + cx] = 1;
  grid[(cy * 2 + 1) * width + (cx * 2 + 1)] = 0;
  stackX[top] = cx;
  stackY[top] = cy;
  top += 1;

  const dx = [1, -1, 0, 0];
  const dy = [0, 0, 1, -1];
  const options: number[] = [];

  while (top > 0) {
    cx = stackX[top - 1];
    cy = stackY[top - 1];
    options.length = 0;
    for (let dir = 0; dir < 4; dir += 1) {
      const nx = cx + dx[dir];
      const ny = cy + dy[dir];
      if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
      if (!visited[ny * cols + nx]) options.push(dir);
    }
    if (options.length === 0) {
      top -= 1;
      continue;
    }
    const pick = options[Math.floor(rng() * options.length)];
    const nx = cx + dx[pick];
    const ny = cy + dy[pick];
    visited[ny * cols + nx] = 1;
    grid[(cy * 2 + 1 + dy[pick]) * width + (cx * 2 + 1 + dx[pick])] = 0;
    grid[(ny * 2 + 1) * width + (nx * 2 + 1)] = 0;
    stackX[top] = nx;
    stackY[top] = ny;
    top += 1;
  }

  const start = 1 * width + 1;
  const exit = (rows * 2 - 1) * width + (cols * 2 - 1);

  // Collect dead ends (and open cells as a fallback) for star placement.
  const deadEnds: number[] = [];
  const openCells: number[] = [];
  for (let cellY = 0; cellY < rows; cellY += 1) {
    for (let cellX = 0; cellX < cols; cellX += 1) {
      const gx = cellX * 2 + 1;
      const gy = cellY * 2 + 1;
      const idx = gy * width + gx;
      if (idx === start || idx === exit) continue;
      openCells.push(idx);
      let openDirs = 0;
      for (let dir = 0; dir < 4; dir += 1) {
        if (grid[(gy + dy[dir]) * width + (gx + dx[dir])] === 0) openDirs += 1;
      }
      if (openDirs === 1) deadEnds.push(idx);
    }
  }

  const shuffle = (arr: number[]) => {
    for (let i = arr.length - 1; i > 0; i -= 1) {
      const j = Math.floor(rng() * (i + 1));
      const tmp = arr[i];
      arr[i] = arr[j];
      arr[j] = tmp;
    }
  };

  shuffle(deadEnds);
  shuffle(openCells);
  const stars: number[] = [];
  const wanted = Math.max(0, Math.min(starCount, openCells.length));
  for (const idx of deadEnds) {
    if (stars.length >= wanted) break;
    stars.push(idx);
  }
  for (const idx of openCells) {
    if (stars.length >= wanted) break;
    if (!stars.includes(idx)) stars.push(idx);
  }

  const maze: MazeData = {
    cols,
    rows,
    width,
    height,
    grid,
    start,
    exit,
    stars,
    solutionSteps: 0,
  };
  maze.solutionSteps = Math.max(0, gridDistance(maze, start, exit));
  return maze;
}

/** A generous par time for one garden, derived from the shortest path. */
export function parSeconds(maze: MazeData): number {
  const steps = Math.max(8, maze.solutionSteps);
  return Math.round(6 + steps * 0.72);
}

/** Points for a cleared garden: clear + stars + a brisk time bonus. */
export function scoreGarden(par: number, seconds: number, stars: number, totalStars: number): number {
  const clear = 60;
  const starPoints = Math.max(0, Math.min(stars, totalStars)) * 20;
  const timeBonus = Math.max(0, Math.min(90, Math.round((par - seconds) * 3)));
  return clear + starPoints + timeBonus;
}

export function mazeScore(points: number[]): number {
  return points.reduce((sum, p) => sum + Math.max(0, Math.round(p)), 0);
}

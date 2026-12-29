import { describe, expect, it } from 'vitest';
import {
  GARDENS_PER_ROUND,
  MAZE_DIFFICULTIES,
  MAZE_DIFFICULTY_ORDER,
  generateMaze,
  gridDistance,
  isOpen,
  mazeScore,
  mazeSize,
  parSeconds,
  scoreGarden,
  type MazeData,
} from './logic';

function mazeFromRows(rows: number[][]): MazeData {
  const height = rows.length;
  const width = rows[0].length;
  const grid = Uint8Array.from(rows.flat());
  return {
    cols: (width - 1) / 2,
    rows: (height - 1) / 2,
    width,
    height,
    grid,
    start: 0,
    exit: grid.length - 1,
    stars: [],
    solutionSteps: 0,
  };
}

function bfsFrom(maze: MazeData, from: number): Int32Array {
  const dist = new Int32Array(maze.width * maze.height).fill(-1);
  const queue = new Int32Array(maze.width * maze.height);
  let head = 0;
  let tail = 0;
  dist[from] = 0;
  queue[tail] = from;
  tail += 1;
  const dirs = [1, -1, maze.width, -maze.width];
  while (head < tail) {
    const cur = queue[head];
    head += 1;
    const cx = cur % maze.width;
    for (const d of dirs) {
      const next = cur + d;
      if (next < 0 || next >= maze.width * maze.height) continue;
      if (d === 1 && cx === maze.width - 1) continue;
      if (d === -1 && cx === 0) continue;
      if (maze.grid[next] === 1 || dist[next] !== -1) continue;
      dist[next] = dist[cur] + 1;
      queue[tail] = next;
      tail += 1;
    }
  }
  return dist;
}

function cellOpenDirs(maze: MazeData, gx: number, gy: number): number {
  let open = 0;
  if (maze.grid[(gy - 1) * maze.width + gx] === 0) open += 1;
  if (maze.grid[(gy + 1) * maze.width + gx] === 0) open += 1;
  if (maze.grid[gy * maze.width + (gx - 1)] === 0) open += 1;
  if (maze.grid[gy * maze.width + (gx + 1)] === 0) open += 1;
  return open;
}

function deadEndCells(maze: MazeData): number[] {
  const ends: number[] = [];
  for (let cy = 0; cy < maze.rows; cy += 1) {
    for (let cx = 0; cx < maze.cols; cx += 1) {
      const gx = cx * 2 + 1;
      const gy = cy * 2 + 1;
      const idx = gy * maze.width + gx;
      if (idx === maze.start || idx === maze.exit) continue;
      if (cellOpenDirs(maze, gx, gy) === 1) ends.push(idx);
    }
  }
  return ends;
}

const SEEDS = [7, 42, 1337];
const TEST_MAZES = MAZE_DIFFICULTY_ORDER.flatMap((difficulty) =>
  SEEDS.map((seed) => ({ difficulty, seed })),
);

describe('maze difficulty configuration and sizing', () => {
  it('defines three ordered difficulties with consistent hints', () => {
    expect(MAZE_DIFFICULTY_ORDER).toEqual(['gentle', 'classic', 'twisty']);
    expect(GARDENS_PER_ROUND).toBe(3);
    expect(Object.keys(MAZE_DIFFICULTIES).sort()).toEqual([...MAZE_DIFFICULTY_ORDER].sort());
    for (const id of MAZE_DIFFICULTY_ORDER) {
      const cfg = MAZE_DIFFICULTIES[id];
      expect(cfg.id).toBe(id);
      expect(cfg.baseCols).toBeGreaterThanOrEqual(7);
      expect(cfg.baseRows).toBeGreaterThanOrEqual(7);
      expect(cfg.stars).toBeGreaterThanOrEqual(3);
      expect(cfg.label.length).toBeGreaterThan(0);
      expect(cfg.hint).toContain(`${cfg.baseCols}×${cfg.baseRows} walls`);
      const starWords: Record<number, string> = { 3: 'three', 4: 'four', 5: 'five' };
      expect(cfg.hint).toContain(`${starWords[cfg.stars]} stars`);
    }
  });

  it('grows each garden in a round by one cell up to the third garden', () => {
    for (const id of MAZE_DIFFICULTY_ORDER) {
      const cfg = MAZE_DIFFICULTIES[id];
      expect(mazeSize(id, 0)).toEqual({ cols: cfg.baseCols, rows: cfg.baseRows, stars: cfg.stars });
      expect(mazeSize(id, 1)).toEqual({ cols: cfg.baseCols + 1, rows: cfg.baseRows + 1, stars: cfg.stars });
      expect(mazeSize(id, 2)).toEqual({ cols: cfg.baseCols + 2, rows: cfg.baseRows + 2, stars: cfg.stars });
    }
    expect(mazeSize('gentle', 0)).toEqual({ cols: 7, rows: 7, stars: 3 });
    expect(mazeSize('classic', 2)).toEqual({ cols: 12, rows: 11, stars: 4 });
    expect(mazeSize('twisty', 1)).toEqual({ cols: 14, rows: 12, stars: 5 });
  });

  it('clamps out-of-range garden indices', () => {
    expect(mazeSize('gentle', -3)).toEqual(mazeSize('gentle', 0));
    expect(mazeSize('gentle', 3)).toEqual(mazeSize('gentle', 2));
    expect(mazeSize('twisty', 99)).toEqual(mazeSize('twisty', 2));
  });
});

describe('isOpen', () => {
  // 0 = floor, 1 = wall. Width 5, height 3.
  const maze = mazeFromRows([
    [0, 0, 0, 1, 0],
    [1, 1, 0, 1, 0],
    [0, 0, 0, 0, 0],
  ]);

  it('distinguishes open floor from walls', () => {
    expect(isOpen(maze, 0, 0)).toBe(true);
    expect(isOpen(maze, 2, 0)).toBe(true);
    expect(isOpen(maze, 2, 1)).toBe(true);
    expect(isOpen(maze, 4, 2)).toBe(true);
    expect(isOpen(maze, 3, 0)).toBe(false);
    expect(isOpen(maze, 0, 1)).toBe(false);
  });

  it('returns false outside the grid', () => {
    expect(isOpen(maze, -1, 0)).toBe(false);
    expect(isOpen(maze, 0, -1)).toBe(false);
    expect(isOpen(maze, 5, 0)).toBe(false);
    expect(isOpen(maze, 0, 3)).toBe(false);
    expect(isOpen(maze, 5, 3)).toBe(false);
  });
});

describe('gridDistance', () => {
  it('returns 0 for the same cell and 1 for adjacent open cells', () => {
    const maze = mazeFromRows([
      [0, 0, 0, 1, 0],
      [1, 1, 0, 1, 0],
      [0, 0, 0, 0, 0],
    ]);
    expect(gridDistance(maze, 0, 0)).toBe(0);
    expect(gridDistance(maze, 0, 1)).toBe(1);
    expect(gridDistance(maze, 7, 2)).toBe(1);
  });

  it('finds the shortest path through a winding corridor', () => {
    const maze = mazeFromRows([
      [0, 0, 0, 1, 0],
      [1, 1, 0, 1, 0],
      [0, 0, 0, 0, 0],
    ]);
    expect(gridDistance(maze, 0, 10)).toBe(6);
    expect(gridDistance(maze, 10, 0)).toBe(6);
    expect(gridDistance(maze, 4, 14)).toBe(2);
  });

  it('returns -1 for unreachable cells and blocked targets', () => {
    const maze = mazeFromRows([
      [0, 1, 1, 0],
      [0, 1, 1, 0],
    ]);
    expect(gridDistance(maze, 0, 3)).toBe(-1);
    expect(gridDistance(maze, 0, 5)).toBe(-1);
  });

  it('does not wrap around the left or right edges of a row', () => {
    const leftWrap = mazeFromRows([
      [0, 1, 1, 1],
      [0, 1, 1, 1],
    ]);
    expect(gridDistance(leftWrap, 0, 4)).toBe(1);
    expect(gridDistance(leftWrap, 4, 0)).toBe(1);

    const isolatedEdges = mazeFromRows([
      [0, 1, 1, 0],
      [0, 1, 1, 0],
    ]);
    expect(gridDistance(isolatedEdges, 0, 3)).toBe(-1);

    const rightWrap = mazeFromRows([
      [0, 1, 1, 0],
      [0, 1, 1, 0],
    ]);
    expect(gridDistance(rightWrap, 3, 0)).toBe(-1);
  });

  it('handles a single-row straight corridor', () => {
    const corridor = mazeFromRows([[0, 0, 0, 0, 0, 0]]);
    expect(gridDistance(corridor, 0, 5)).toBe(5);
    expect(gridDistance(corridor, 2, 4)).toBe(2);
  });
});

describe('generateMaze', () => {
  it('is deterministic for a seed and differs across seeds', () => {
    const a = generateMaze(12345, 7, 7, 3);
    const b = generateMaze(12345, 7, 7, 3);
    expect(a.grid).toEqual(b.grid);
    expect(a.stars).toEqual(b.stars);
    expect(a.start).toBe(b.start);
    expect(a.exit).toBe(b.exit);
    expect(a.solutionSteps).toBe(b.solutionSteps);
    expect(a.grid).not.toBe(b.grid);
    expect(a.stars).not.toBe(b.stars);

    const other = generateMaze(12346, 7, 7, 3);
    expect(Array.from(other.grid)).not.toEqual(Array.from(a.grid));
  });

  it('normalizes negative seeds to unsigned 32-bit values', () => {
    const signed = generateMaze(-7, 7, 7, 3);
    const unsigned = generateMaze((-7) >>> 0, 7, 7, 3);
    expect(signed.grid).toEqual(unsigned.grid);
    expect(signed.stars).toEqual(unsigned.stars);
    expect(signed.solutionSteps).toBe(unsigned.solutionSteps);
  });

  it.each(TEST_MAZES)('builds the right geometry for $difficulty seed $seed', ({ difficulty, seed }) => {
    const cfg = MAZE_DIFFICULTIES[difficulty];
    const { cols, rows, stars } = mazeSize(difficulty, 0);
    const maze = generateMaze(seed, cols, rows, stars);
    const width = cols * 2 + 1;
    const height = rows * 2 + 1;

    expect(maze.cols).toBe(cols);
    expect(maze.rows).toBe(rows);
    expect(maze.width).toBe(width);
    expect(maze.height).toBe(height);
    expect(maze.grid).toHaveLength(width * height);
    expect(maze.start).toBe(width + 1);
    expect(maze.exit).toBe((height - 2) * width + (width - 2));
    expect(maze.grid[maze.start]).toBe(0);
    expect(maze.grid[maze.exit]).toBe(0);

    // Outer border is solid wall.
    for (let x = 0; x < width; x += 1) {
      expect(maze.grid[x]).toBe(1);
      expect(maze.grid[(height - 1) * width + x]).toBe(1);
    }
    for (let y = 0; y < height; y += 1) {
      expect(maze.grid[y * width]).toBe(1);
      expect(maze.grid[y * width + width - 1]).toBe(1);
    }
    // Even/even posts remain walls.
    for (let y = 0; y < height; y += 2) {
      for (let x = 0; x < width; x += 2) {
        expect(maze.grid[y * width + x]).toBe(1);
      }
    }
    expect(maze.stars).toHaveLength(cfg.stars);
  });

  it.each(TEST_MAZES)('carves a perfect connected maze for $difficulty seed $seed', ({ difficulty, seed }) => {
    const { cols, rows, stars } = mazeSize(difficulty, 0);
    const maze = generateMaze(seed, cols, rows, stars);
    const total = maze.width * maze.height;

    let openCount = 0;
    for (let i = 0; i < total; i += 1) if (maze.grid[i] === 0) openCount += 1;
    // cols*rows cell centres plus cols*rows-1 carved corridors.
    expect(openCount).toBe(2 * cols * rows - 1);

    const dist = bfsFrom(maze, maze.start);
    for (let i = 0; i < total; i += 1) {
      if (maze.grid[i] === 0) expect(dist[i]).toBeGreaterThanOrEqual(0);
    }
    expect(dist[maze.exit]).toBeGreaterThan(0);
    expect(maze.solutionSteps).toBe(dist[maze.exit]);
    expect(maze.solutionSteps).toBe(gridDistance(maze, maze.start, maze.exit));

    // Every cell centre is open.
    for (let cy = 0; cy < rows; cy += 1) {
      for (let cx = 0; cx < cols; cx += 1) {
        expect(maze.grid[(cy * 2 + 1) * maze.width + (cx * 2 + 1)]).toBe(0);
      }
    }
  });

  it.each(TEST_MAZES)('places reachable stars in dead ends for $difficulty seed $seed', ({ difficulty, seed }) => {
    const { cols, rows, stars } = mazeSize(difficulty, 0);
    const maze = generateMaze(seed, cols, rows, stars);
    const dist = bfsFrom(maze, maze.start);
    const deadEnds = new Set(deadEndCells(maze));

    expect(deadEnds.size).toBeGreaterThanOrEqual(stars);
    expect(new Set(maze.stars).size).toBe(stars);
    for (const star of maze.stars) {
      expect(star).not.toBe(maze.start);
      expect(star).not.toBe(maze.exit);
      expect(maze.grid[star]).toBe(0);
      expect(dist[star]).toBeGreaterThanOrEqual(0);
      expect(isOpen(maze, star % maze.width, Math.floor(star / maze.width))).toBe(true);
      const gx = star % maze.width;
      const gy = Math.floor(star / maze.width);
      expect(gx % 2).toBe(1);
      expect(gy % 2).toBe(1);
      expect(deadEnds.has(star)).toBe(true);
    }
  });

  it('respects star count bounds and falls back to open cells when needed', () => {
    expect(generateMaze(5, 7, 7, 0).stars).toEqual([]);
    expect(generateMaze(5, 7, 7, -4).stars).toEqual([]);

    const tiny = generateMaze(5, 2, 2, 100);
    expect(tiny.stars).toHaveLength(2);
    expect(new Set(tiny.stars).size).toBe(2);
    for (const star of tiny.stars) {
      expect(star).not.toBe(tiny.start);
      expect(star).not.toBe(tiny.exit);
      expect(tiny.grid[star]).toBe(0);
    }

    const small = generateMaze(99, 3, 3, 100);
    expect(small.stars).toHaveLength(7);
    expect(new Set(small.stars).size).toBe(7);
    expect(small.stars).not.toContain(small.start);
    expect(small.stars).not.toContain(small.exit);
  });

  it('supports a 1×1-cell garden with start equal to exit', () => {
    const maze = generateMaze(1, 1, 1, 3);
    expect(maze.width).toBe(3);
    expect(maze.height).toBe(3);
    expect(maze.start).toBe(maze.exit);
    expect(maze.solutionSteps).toBe(0);
    expect(maze.stars).toEqual([]);
  });

  it('generates different layouts for different sizes with the same seed', () => {
    const gentle = generateMaze(42, 7, 7, 3);
    const classic = generateMaze(42, 10, 9, 4);
    const twisty = generateMaze(42, 13, 11, 5);
    expect(gentle.grid.length).toBeLessThan(classic.grid.length);
    expect(classic.grid.length).toBeLessThan(twisty.grid.length);
    expect(classic.stars).toHaveLength(4);
    expect(twisty.stars).toHaveLength(5);
  });
});

describe('parSeconds', () => {
  it('derives a generous par from the shortest path with an 8-step floor', () => {
    const withSteps = (solutionSteps: number) => parSeconds({ ...generateMaze(1, 2, 2, 0), solutionSteps });
    expect(parSeconds({ ...generateMaze(1, 2, 2, 0), solutionSteps: 0 })).toBe(12);
    expect(withSteps(3)).toBe(12);
    expect(withSteps(8)).toBe(12);
    expect(withSteps(10)).toBe(13);
    expect(withSteps(20)).toBe(20);
    expect(withSteps(50)).toBe(42);
    expect(withSteps(100)).toBe(78);
  });
});

describe('scoreGarden', () => {
  it('combines clear points, star points and a brisk time bonus', () => {
    expect(scoreGarden(30, 20, 3, 4)).toBe(150);
    expect(scoreGarden(30, 30, 1, 4)).toBe(80);
    expect(scoreGarden(30, 60, 4, 4)).toBe(140);
  });

  it('caps the time bonus between 0 and 90 points', () => {
    expect(scoreGarden(100, 0, 2, 2)).toBe(190);
    expect(scoreGarden(30, 0, 0, 4)).toBe(150);
    expect(scoreGarden(30, -5, 0, 4)).toBe(150);
    expect(scoreGarden(30, 60, 0, 4)).toBe(60);
  });

  it('rounds the time bonus to the nearest whole point', () => {
    expect(scoreGarden(10, 9.1, 0, 4)).toBe(63);
    expect(scoreGarden(10, 9.2, 0, 4)).toBe(62);
    expect(scoreGarden(10, 9.9, 0, 4)).toBe(60);
  });

  it('clamps collected stars to 0..totalStars', () => {
    expect(scoreGarden(30, 30, 6, 4)).toBe(140);
    expect(scoreGarden(30, 30, -2, 4)).toBe(60);
    expect(scoreGarden(0, 0, 0, 0)).toBe(60);
    expect(scoreGarden(0, 0, 5, 0)).toBe(60);
  });
});

describe('mazeScore', () => {
  it('sums positive rounded garden scores', () => {
    expect(mazeScore([])).toBe(0);
    expect(mazeScore([100])).toBe(100);
    expect(mazeScore([100, 50, 25])).toBe(175);
    expect(mazeScore([50.6, 10.2, 0.4])).toBe(61);
    expect(mazeScore([5.5, 4.5])).toBe(11);
  });

  it('ignores negative entries', () => {
    expect(mazeScore([-20, -0.4])).toBe(0);
    expect(mazeScore([-20.4, 5.5, -100, 30])).toBe(36);
  });
});

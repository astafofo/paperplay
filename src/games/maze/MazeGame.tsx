import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Play, RotateCcw } from 'lucide-react';
import { useGame } from '../GameContext';
import { useGameSession } from '../useGameSession';
import { clamp, isTypingTarget, roundRect, type GameProps } from '../types';
import { useGameProgress } from '../../lib/store';
import { formatClock, formatNumber } from '../../lib/format';
import { GameArtwork } from '../../components/GameArtwork';
import { fillPoly, hash01, readPalette, syncCanvas, withAlpha, type CanvasPalette } from '../canvas';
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
  type MazeDifficulty,
} from './logic';
import './maze.css';

let savedDifficulty: MazeDifficulty = 'classic';

type Dir = 'up' | 'down' | 'left' | 'right';

const DIR_VEC: Record<Dir, [number, number]> = {
  up: [0, -1],
  down: [0, 1],
  left: [-1, 0],
  right: [1, 0],
};

interface GardenSummary {
  garden: number;
  seconds: number;
  stars: number;
  totalStars: number;
  points: number;
  par: number;
}

interface RoundResult {
  points: number;
  seconds: number;
  stars: number;
  possibleStars: number;
  difficulty: MazeDifficulty;
  newBest: boolean;
}

interface MazeRun {
  difficulty: MazeDifficulty;
  seedBase: number;
  gardenIndex: number;
  maze: MazeData;
  par: number;
  px: number;
  py: number;
  tx: number;
  ty: number;
  seconds: number;
  collected: Set<number>;
  starsGot: number;
  gardenDone: boolean;
  gardens: GardenSummary[];
  t: number;
}

function loadGarden(run: MazeRun, index: number): void {
  const size = mazeSize(run.difficulty, index);
  const seed = (run.seedBase + Math.imul(index + 1, 0x9e3779b1)) >>> 0;
  const maze = generateMaze(seed, size.cols, size.rows, size.stars);
  run.gardenIndex = index;
  run.maze = maze;
  run.par = parSeconds(maze);
  run.px = maze.start % maze.width;
  run.py = Math.floor(maze.start / maze.width);
  run.tx = run.px;
  run.ty = run.py;
  run.seconds = 0;
  run.collected = new Set<number>();
  run.starsGot = 0;
  run.gardenDone = false;
  // Sanity: the generator always carves a connected maze; keep the exit reachable.
  if (gridDistance(maze, maze.start, maze.exit) < 0) {
    run.maze = { ...maze, exit: maze.start };
  }
}

function createRun(difficulty: MazeDifficulty): MazeRun {
  const seedBase = (Date.now() ^ Math.floor(Math.random() * 0xffffffff)) >>> 0;
  const run: MazeRun = {
    difficulty,
    seedBase,
    gardenIndex: 0,
    maze: generateMaze(seedBase, 1, 1, 0),
    par: 1,
    px: 1,
    py: 1,
    tx: 1,
    ty: 1,
    seconds: 0,
    collected: new Set<number>(),
    starsGot: 0,
    gardenDone: false,
    gardens: [],
    t: 0,
  };
  loadGarden(run, 0);
  return run;
}

/* ————————————————————————— Drawing ————————————————————————— */

function starPath(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, rot: number): void {
  ctx.beginPath();
  for (let i = 0; i < 10; i += 1) {
    const rr = i % 2 === 0 ? r : r * 0.46;
    const a = -Math.PI / 2 + (i * Math.PI) / 5 + rot;
    const px = cx + Math.cos(a) * rr;
    const py = cy + Math.sin(a) * rr;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function drawMaze(ctx: CanvasRenderingContext2D, run: MazeRun, W: number, H: number, pal: CanvasPalette, reduced: boolean): void {
  const t = run.t;
  const m = run.maze;
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = pal.paper;
  ctx.fillRect(0, 0, W, H);

  // Soft desk corner shapes behind the sheet.
  ctx.save();
  ctx.globalAlpha = 0.5;
  fillPoly(ctx, [[-40, H * 0.2], [W * 0.22, -30], [W * 0.34, -30], [W * 0.05, H * 0.34]], withAlpha(pal.sage, 0.26));
  fillPoly(ctx, [[W + 40, H * 0.7], [W * 0.8, H + 30], [W * 0.68, H + 30], [W * 0.93, H * 0.62]], withAlpha(pal.honey, 0.3));
  ctx.restore();

  const top = H < 430 ? 50 : 64;
  const padX = 10;
  const padB = 12;
  // On tall, narrow screens the touch pad sits below the sheet; keep the board clear of it.
  const padReserve = W <= 640 && H >= 480 ? 150 : 0;
  const availW = W - padX * 2;
  const availH = H - top - padB - padReserve;
  const cell = Math.max(6, Math.min(availW / m.width, availH / m.height, 62));
  const bw = cell * m.width;
  const bh = cell * m.height;
  const ox = Math.round((W - bw) / 2);
  const oy = Math.round(top + (availH - bh) / 2);

  // Sheet with shadow and tape corners.
  ctx.save();
  ctx.fillStyle = withAlpha(pal.ink, 0.14);
  roundRect(ctx, ox - 5, oy - 4, bw + 20, bh + 20, 12);
  ctx.fill();
  ctx.fillStyle = pal.white;
  roundRect(ctx, ox - 10, oy - 10, bw + 20, bh + 20, 12);
  ctx.fill();
  ctx.strokeStyle = pal.paperEdge;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = pal.paperSoft;
  ctx.fillRect(ox, oy, bw, bh);
  ctx.restore();

  const cx0 = (gx: number) => ox + (gx + 0.5) * cell;
  const cy0 = (gy: number) => oy + (gy + 0.5) * cell;

  // Floor decals: start pad and coral exit gate.
  const exitX = m.exit % m.width;
  const exitY = Math.floor(m.exit / m.width);
  ctx.fillStyle = withAlpha(pal.coral, 0.9);
  ctx.fillRect(ox + exitX * cell + 1, oy + exitY * cell + 1, cell - 2, cell - 2);
  ctx.strokeStyle = pal.ink;
  ctx.lineWidth = 1.4;
  ctx.strokeRect(ox + exitX * cell + 2.5, oy + exitY * cell + 2.5, cell - 5, cell - 5);
  // Pennant in the exit
  const flagScale = cell / 44;
  ctx.save();
  ctx.translate(cx0(exitX), cy0(exitY));
  ctx.scale(flagScale, flagScale);
  ctx.strokeStyle = pal.ink;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(-5, 13);
  ctx.lineTo(-5, -14);
  ctx.stroke();
  fillPoly(ctx, [[-4, -14], [12, -8], [-4, -1]], pal.rice, pal.ink, 2.2);
  ctx.restore();

  const startX = m.start % m.width;
  const startY = Math.floor(m.start / m.width);
  ctx.strokeStyle = withAlpha(pal.sageDeep, 0.75);
  ctx.lineWidth = 1.6;
  ctx.setLineDash([3, 3]);
  ctx.beginPath();
  ctx.arc(cx0(startX), cy0(startY), cell * 0.3, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // Wall paper strips.
  for (let gy = 0; gy < m.height; gy += 1) {
    for (let gx = 0; gx < m.width; gx += 1) {
      if (m.grid[gy * m.width + gx] !== 1) continue;
      const x = ox + gx * cell;
      const y = oy + gy * cell;
      const shade = hash01(41, gy * m.width + gx);
      ctx.fillStyle = shade > 0.5 ? pal.paperDeep : pal.paperEdge;
      ctx.globalAlpha = 0.72 + shade * 0.2;
      ctx.fillRect(x, y, cell + 0.5, cell + 0.5);
      ctx.globalAlpha = 1;
      ctx.strokeStyle = withAlpha(pal.ink, 0.1);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x + cell * 0.15, y + cell * 0.85);
      ctx.lineTo(x + cell * 0.85, y + cell * 0.15);
      ctx.stroke();
    }
  }

  // Creased ink edges between floor and walls.
  ctx.strokeStyle = pal.ink;
  ctx.lineWidth = clamp(cell * 0.12, 1.4, 2.6);
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (let gy = 0; gy < m.height; gy += 1) {
    for (let gx = 0; gx < m.width; gx += 1) {
      if (m.grid[gy * m.width + gx] !== 0) continue;
      const x = ox + gx * cell;
      const y = oy + gy * cell;
      if (!isOpen(m, gx, gy - 1)) {
        ctx.moveTo(x, y);
        ctx.lineTo(x + cell, y);
      }
      if (!isOpen(m, gx, gy + 1)) {
        ctx.moveTo(x, y + cell);
        ctx.lineTo(x + cell, y + cell);
      }
      if (!isOpen(m, gx - 1, gy)) {
        ctx.moveTo(x, y);
        ctx.lineTo(x, y + cell);
      }
      if (!isOpen(m, gx + 1, gy)) {
        ctx.moveTo(x + cell, y);
        ctx.lineTo(x + cell, y + cell);
      }
    }
  }
  ctx.stroke();

  // Honey stars still waiting in dead ends.
  for (const idx of m.stars) {
    if (run.collected.has(idx)) continue;
    const gx = idx % m.width;
    const gy = Math.floor(idx / m.width);
    const bob = reduced ? 0 : Math.sin(t * 2.8 + idx * 0.7) * cell * 0.06;
    const r = Math.max(4, cell * 0.31);
    ctx.fillStyle = withAlpha(pal.honey, 0.26);
    ctx.beginPath();
    ctx.arc(cx0(gx), cy0(gy) + bob, r * 1.7, 0, Math.PI * 2);
    ctx.fill();
    starPath(ctx, cx0(gx), cy0(gy) + bob, r, reduced ? 0 : Math.sin(t * 1.2 + idx) * 0.16);
    ctx.fillStyle = pal.honey;
    ctx.fill();
    ctx.strokeStyle = pal.ink;
    ctx.lineWidth = clamp(cell * 0.06, 1.1, 1.8);
    ctx.lineJoin = 'round';
    ctx.stroke();
  }

  // Folded sage marker.
  const pxC = ox + (run.px + 0.5) * cell;
  const pyC = oy + (run.py + 0.5) * cell;
  const bob = reduced ? 0 : Math.sin(t * 7) * cell * 0.035;
  ctx.fillStyle = withAlpha(pal.ink, 0.2);
  ctx.beginPath();
  ctx.ellipse(pxC, pyC + cell * 0.33, cell * 0.3, cell * 0.11, 0, 0, Math.PI * 2);
  ctx.fill();
  if (!reduced) {
    const pulse = 0.5 + 0.5 * Math.sin(t * 4.2);
    ctx.strokeStyle = withAlpha(pal.sageDeep, 0.34 + pulse * 0.24);
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(pxC, pyC, cell * (0.5 + pulse * 0.14), 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.save();
  ctx.translate(pxC, pyC + bob);
  const s = cell / 46;
  ctx.scale(s, s);
  fillPoly(ctx, [[0, -22], [17, 0], [0, 22], [-17, 0]], pal.sage, pal.ink, 2.8);
  fillPoly(ctx, [[0, -22], [17, 0], [0, 2], [-5, -5]], withAlpha(pal.rice, 0.86));
  fillPoly(ctx, [[0, 2], [17, 0], [0, 22], [6, 8]], withAlpha(pal.sageDeep, 0.46));
  ctx.fillStyle = pal.ink;
  ctx.beginPath();
  ctx.arc(0, 1, 2.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/* ————————————————————————— Component ————————————————————————— */

export default function MazeGame({ autoStart = false }: GameProps) {
  const { phase, paused, sfx, recordScore, setPhase, reducedMotion } = useGame();
  const progress = useGameProgress('maze');
  useGameSession(phase, paused);

  const [difficulty, setDifficulty] = useState<MazeDifficulty>(savedDifficulty);
  const [hud, setHud] = useState({ garden: 1, seconds: 0, stars: 0, totalStars: 0 });
  const [summary, setSummary] = useState<GardenSummary | null>(null);
  const [result, setResult] = useState<RoundResult | null>(null);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const runRef = useRef<MazeRun | null>(null);
  const palRef = useRef<CanvasPalette>(readPalette());
  const heldRef = useRef<Dir[]>([]);
  const oneShotRef = useRef<Dir | null>(null);
  const swipeRef = useRef<{ id: number; x: number; y: number } | null>(null);
  const progressRef = useRef(progress);
  const sfxRef = useRef(sfx);
  const autoStartedRef = useRef(false);

  useEffect(() => {
    progressRef.current = progress;
  }, [progress]);

  useEffect(() => {
    sfxRef.current = sfx;
  }, [sfx]);

  const startRound = useCallback(
    (next: MazeDifficulty) => {
      savedDifficulty = next;
      const run = createRun(next);
      runRef.current = run;
      heldRef.current = [];
      oneShotRef.current = null;
      swipeRef.current = null;
      palRef.current = readPalette();
      setDifficulty(next);
      setSummary(null);
      setResult(null);
      setHud({ garden: 1, seconds: 0, stars: 0, totalStars: run.maze.stars.length });
      setPhase('playing');
      sfx('page');
    },
    [setPhase, sfx],
  );

  useEffect(() => {
    if (!autoStart || autoStartedRef.current) return;
    autoStartedRef.current = true;
    startRound(savedDifficulty);
  }, [autoStart, startRound]);

  const holdDir = useCallback((dir: Dir) => {
    const held = heldRef.current;
    if (!held.includes(dir)) held.push(dir);
    oneShotRef.current = dir;
  }, []);

  const releaseDir = useCallback((dir: Dir) => {
    heldRef.current = heldRef.current.filter((d) => d !== dir);
  }, []);

  const advanceGarden = useCallback(() => {
    const run = runRef.current;
    if (!run || !run.gardenDone || run.gardenIndex >= GARDENS_PER_ROUND - 1) return;
    loadGarden(run, run.gardenIndex + 1);
    heldRef.current = [];
    oneShotRef.current = null;
    setSummary(null);
    setHud({ garden: run.gardenIndex + 1, seconds: 0, stars: 0, totalStars: run.maze.stars.length });
    sfx('page');
  }, [sfx]);

  // Keyboard controls.
  useEffect(() => {
    if (phase !== 'playing' || paused) return;
    const dirFor = (code: string): Dir | null => {
      if (code === 'ArrowUp' || code === 'KeyW') return 'up';
      if (code === 'ArrowDown' || code === 'KeyS') return 'down';
      if (code === 'ArrowLeft' || code === 'KeyA') return 'left';
      if (code === 'ArrowRight' || code === 'KeyD') return 'right';
      return null;
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return;
      if (isTypingTarget(event.target)) return;
      const dir = dirFor(event.code);
      if (!dir) return;
      event.preventDefault();
      const run = runRef.current;
      if (!run || run.gardenDone) return;
      holdDir(dir);
    };
    const onKeyUp = (event: KeyboardEvent) => {
      const dir = dirFor(event.code);
      if (dir) releaseDir(dir);
    };
    const onBlur = () => {
      heldRef.current = [];
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      heldRef.current = [];
    };
  }, [paused, phase, holdDir, releaseDir]);

  // Main loop.
  useEffect(() => {
    if (phase !== 'playing' || paused) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    if (!runRef.current) runRef.current = createRun(savedDifficulty);

    let raf = 0;
    let last = performance.now();
    let disposed = false;
    let reported = false;

    const finishRound = (run: MazeRun) => {
      if (reported) return;
      reported = true;
      const points = mazeScore(run.gardens.map((g) => g.points));
      const totalSeconds = run.gardens.reduce((s, g) => s + g.seconds, 0);
      const totalStars = run.gardens.reduce((s, g) => s + g.stars, 0);
      const possibleStars = run.gardens.reduce((s, g) => s + g.totalStars, 0);
      const cleared = run.gardens.length;
      const prev = progressRef.current;
      const prevExtra = prev?.extra ?? {};
      const prevBestScore = typeof prevExtra.bestRoundScore === 'number' ? prevExtra.bestRoundScore : 0;
      const prevBestSeconds = typeof prevExtra.bestRoundSeconds === 'number' ? prevExtra.bestRoundSeconds : 0;
      const newBest = points > (prev?.bestScore ?? 0);
      recordScore(points, {
        label: `${points} pts · ${formatClock(totalSeconds)} · ${totalStars}/${possibleStars} stars`,
        extra: {
          bestRoundScore: Math.max(prevBestScore, points),
          bestRoundSeconds:
            prevBestSeconds === 0 ? Math.round(totalSeconds) : Math.min(prevBestSeconds, Math.round(totalSeconds)),
        },
        extraDelta: {
          levels: cleared,
          rounds: 1,
          hardClears: run.difficulty === 'twisty' ? 1 : 0,
        },
      });
      heldRef.current = [];
      setSummary(null);
      setResult({
        points,
        seconds: totalSeconds,
        stars: totalStars,
        possibleStars,
        difficulty: run.difficulty,
        newBest,
      });
      setPhase('ended');
    };

    const arrive = (run: MazeRun) => {
      const m = run.maze;
      const idx = run.ty * m.width + run.tx;
      if (m.stars.includes(idx) && !run.collected.has(idx)) {
        run.collected.add(idx);
        run.starsGot += 1;
        sfxRef.current('star');
      }
      if (idx === m.exit) {
        run.gardenDone = true;
        oneShotRef.current = null;
        const entry: GardenSummary = {
          garden: run.gardenIndex + 1,
          seconds: run.seconds,
          stars: run.starsGot,
          totalStars: m.stars.length,
          points: scoreGarden(run.par, run.seconds, run.starsGot, m.stars.length),
          par: run.par,
        };
        run.gardens.push(entry);
        sfxRef.current('win');
        if (run.gardenIndex >= GARDENS_PER_ROUND - 1) finishRound(run);
        else setSummary(entry);
      }
    };

    const step = (run: MazeRun, dt: number) => {
      run.t += dt;
      if (run.gardenDone) return;
      run.seconds += dt;
      const m = run.maze;
      const atRest = run.px === run.tx && run.py === run.ty;
      if (atRest) {
        const held = heldRef.current;
        const heldDir = held.length > 0 ? held[held.length - 1] : null;
        let dir = heldDir;
        let usedOneShot = false;
        if (!dir && oneShotRef.current) {
          dir = oneShotRef.current;
          usedOneShot = true;
        }
        if (dir) {
          const [dx, dy] = DIR_VEC[dir];
          const nx = run.tx + dx;
          const ny = run.ty + dy;
          if (isOpen(m, nx, ny)) {
            run.tx = nx;
            run.ty = ny;
            oneShotRef.current = null;
            sfxRef.current('step');
          } else if (usedOneShot) {
            oneShotRef.current = null;
          }
        }
      }
      const ddx = run.tx - run.px;
      const ddy = run.ty - run.py;
      const dist = Math.abs(ddx) + Math.abs(ddy);
      if (dist > 0) {
        const stepLen = 12.5 * dt;
        if (dist <= stepLen) {
          run.px = run.tx;
          run.py = run.ty;
          arrive(run);
        } else {
          run.px += Math.sign(ddx) * stepLen;
          run.py += Math.sign(ddy) * stepLen;
        }
      }
    };

    const frame = (now: number) => {
      if (disposed) return;
      const run = runRef.current;
      if (!run) return;
      const dt = Math.min(0.034, Math.max(0.001, (now - last) / 1000));
      last = now;
      const { w: W, h: H } = syncCanvas(canvas, ctx);
      step(run, dt);
      drawMaze(ctx, run, W, H, palRef.current, reducedMotion);

      if (!run.gardenDone) {
        const seconds = Math.floor(run.seconds * 10) / 10;
        setHud((prev) =>
          prev.garden === run.gardenIndex + 1 &&
          prev.seconds === seconds &&
          prev.stars === run.starsGot &&
          prev.totalStars === run.maze.stars.length
            ? prev
            : { garden: run.gardenIndex + 1, seconds, stars: run.starsGot, totalStars: run.maze.stars.length },
        );
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
    };
  }, [paused, phase, recordScore, reducedMotion, setPhase]);

  // Swipe driving.
  const onPointerDown = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    if (phase !== 'playing' || paused) return;
    swipeRef.current = { id: event.pointerId, x: event.clientX, y: event.clientY };
  };
  const onPointerUp = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    const start = swipeRef.current;
    swipeRef.current = null;
    if (!start || start.id !== event.pointerId) return;
    const run = runRef.current;
    if (!run || run.gardenDone) return;
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 18) return;
    let dir: Dir;
    if (Math.abs(dx) > Math.abs(dy)) dir = dx > 0 ? 'right' : 'left';
    else dir = dy > 0 ? 'down' : 'up';
    holdDir(dir);
    releaseDir(dir);
  };
  const onPointerCancel = () => {
    swipeRef.current = null;
  };

  const padDown = (dir: Dir, event: ReactPointerEvent<HTMLButtonElement>) => {
    event.preventDefault();
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // Pointer capture is best-effort.
    }
    const run = runRef.current;
    if (run && !run.gardenDone) holdDir(dir);
  };
  const padUp = (dir: Dir) => {
    releaseDir(dir);
  };

  const bestScore = progress?.bestScore ?? 0;
  const nextGarden = summary ? summary.garden + 1 : 1;

  const titleScreen = (
    <div className="game-screen">
      <div className="game-poster title-split maze-title">
        <div className="title-split__art art-leaf maze-title__leaf">
          <div className="art-leaf__scene">
            <GameArtwork id="maze" />
          </div>
          <div className="art-leaf__body">
            <p className="art-leaf__caption">Three gardens, each a little deeper than the last.</p>
            <div className="art-leaf__chips">
              <span>Seeded mazes</span>
              <span>Gather stars</span>
              <span>Find the gate</span>
            </div>
          </div>
        </div>

        <div className="title-split__copy">
          <span className="eyebrow">Plate 05 · Puzzle · 1 player</span>
          <h2 className="game-poster__title">
            Paper <em>Maze</em>
          </h2>
          <p className="game-poster__tagline">A quiet labyrinth of creased walls.</p>
          <p className="game-poster__lead">
            Every round folds three fresh gardens from a single seed. Walk from the sage marker to the
            coral gate, duck into dead ends for honey stars, and move briskly for a richer time bonus.
          </p>

          <div className="maze-difficulty-block">
            <span className="eyebrow eyebrow--plain" style={{ fontSize: '0.62rem' }}>
              Choose a garden size
            </span>
            <div className="game-difficulty" role="group" aria-label="Garden difficulty">
              {MAZE_DIFFICULTY_ORDER.map((id) => {
                const item = MAZE_DIFFICULTIES[id];
                return (
                  <button
                    key={id}
                    type="button"
                    className="game-difficulty__btn"
                    aria-pressed={difficulty === id}
                    onClick={() => {
                      setDifficulty(id);
                      sfx('tap');
                    }}
                  >
                    <span className="game-difficulty__label">{item.label}</span>
                    <span className="game-difficulty__hint">{item.hint}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <ol className="game-poster__steps">
            <li>
              <span>01</span> Arrow keys or WASD walk the sage marker one crease at a time.
            </li>
            <li>
              <span>02</span> On touch, swipe the map or hold the on-screen pad. Stars sit in dead ends worth the detour.
            </li>
            <li>
              <span>03</span> Clear all three gardens to finish the round. Each clear is 60 points, each star 20, plus a time bonus.
            </li>
          </ol>

          <div className="game-actions">
            <button type="button" className="btn btn--coral btn--lg" onClick={() => startRound(difficulty)}>
              <Play size={18} fill="currentColor" aria-hidden="true" /> Unfold a maze
            </button>
            <span className="game-note" style={{ marginTop: 0 }}>
              {bestScore > 0 ? `Best round: ${formatNumber(bestScore)} pts` : 'Keyboard: Arrows / WASD · Touch: swipe or pad'}
            </span>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="maze-game" data-accent="sage">
      {phase === 'title' ? (
        titleScreen
      ) : (
        <>
          <canvas
            ref={canvasRef}
            className="maze-canvas"
            aria-label="Paper Maze play field: guide the folded sage marker to the coral gate"
            onPointerDown={onPointerDown}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerCancel}
          />

          <div className="maze-hud" aria-hidden="true">
            <div className="maze-hud__row">
              <span className="maze-stat">
                <span>Garden</span>
                <strong>
                  {hud.garden} / {GARDENS_PER_ROUND}
                </strong>
              </span>
              <span className="maze-stat">
                <span>Stars</span>
                <strong>
                  {hud.stars} / {hud.totalStars}
                </strong>
              </span>
              <span className="maze-stat">
                <span>Time</span>
                <strong>{formatClock(hud.seconds)}</strong>
              </span>
            </div>
            {bestScore > 0 ? (
              <span className="maze-best">Best {formatNumber(bestScore)} pts</span>
            ) : null}
          </div>

          <div className="maze-pad" role="group" aria-label="Walking controls">
            <button
              type="button"
              className="maze-pad__btn maze-pad__btn--up"
              aria-label="Walk up"
              onPointerDown={(event) => padDown('up', event)}
              onPointerUp={() => padUp('up')}
              onPointerCancel={() => padUp('up')}
              onLostPointerCapture={() => padUp('up')}
            >
              <ArrowUp size={20} aria-hidden="true" />
            </button>
            <button
              type="button"
              className="maze-pad__btn maze-pad__btn--left"
              aria-label="Walk left"
              onPointerDown={(event) => padDown('left', event)}
              onPointerUp={() => padUp('left')}
              onPointerCancel={() => padUp('left')}
              onLostPointerCapture={() => padUp('left')}
            >
              <ArrowLeft size={20} aria-hidden="true" />
            </button>
            <button
              type="button"
              className="maze-pad__btn maze-pad__btn--right"
              aria-label="Walk right"
              onPointerDown={(event) => padDown('right', event)}
              onPointerUp={() => padUp('right')}
              onPointerCancel={() => padUp('right')}
              onLostPointerCapture={() => padUp('right')}
            >
              <ArrowRight size={20} aria-hidden="true" />
            </button>
            <button
              type="button"
              className="maze-pad__btn maze-pad__btn--down"
              aria-label="Walk down"
              onPointerDown={(event) => padDown('down', event)}
              onPointerUp={() => padUp('down')}
              onPointerCancel={() => padUp('down')}
              onLostPointerCapture={() => padUp('down')}
            >
              <ArrowDown size={20} aria-hidden="true" />
            </button>
          </div>

          <p className="sr-only" aria-live="polite">
            Garden {hud.garden} of {GARDENS_PER_ROUND}, {hud.stars} of {hud.totalStars} stars gathered, {formatClock(hud.seconds)} elapsed.
          </p>

          {summary && phase === 'playing' ? (
            <div className="game-end" role="dialog" aria-modal="true" aria-labelledby="maze-garden-title">
              <div className="game-end__sheet">
                <span className="stamp game-end__stamp">Clear</span>
                <span className="eyebrow">
                  Garden {summary.garden} of {GARDENS_PER_ROUND} · {MAZE_DIFFICULTIES[difficulty].label}
                </span>
                <h2 id="maze-garden-title">The gate swings open.</h2>
                <p className="game-end__lead">
                  {summary.garden === 1
                    ? 'One garden folded behind you. The next one grows a ring wider.'
                    : 'Two down. One more garden stands between you and the round card.'}
                </p>
                <div className="game-end__stats">
                  <div className="game-end__stat">
                    <span>Time</span>
                    <strong>{formatClock(summary.seconds)}</strong>
                  </div>
                  <div className="game-end__stat">
                    <span>Stars</span>
                    <strong>
                      {summary.stars} / {summary.totalStars}
                    </strong>
                  </div>
                  <div className="game-end__stat">
                    <span>Points</span>
                    <strong>{summary.points}</strong>
                  </div>
                </div>
                <div className="game-actions game-actions--center">
                  <button type="button" className="btn btn--coral btn--lg" onClick={advanceGarden} autoFocus>
                    Into garden {nextGarden} <ArrowRight size={17} aria-hidden="true" />
                  </button>
                </div>
                <p className="game-end__note">Par for this garden was {formatClock(summary.par)}. Stars pay 20 points each.</p>
              </div>
            </div>
          ) : null}

          {phase === 'ended' && result ? (
            <div className="game-end" role="dialog" aria-modal="true" aria-labelledby="maze-end-title">
              <div className="game-end__sheet">
                <span className="stamp game-end__stamp">{result.newBest ? 'Best' : 'Done'}</span>
                <span className="eyebrow">
                  Round complete · {MAZE_DIFFICULTIES[result.difficulty].label}
                </span>
                <h2 id="maze-end-title">{result.newBest ? 'A finer maze runner.' : 'All three gardens cleared.'}</h2>
                <p className="game-end__lead">
                  {result.newBest
                    ? 'Three gates opened and a new best round is in the folio. Try a twisty garden for a sterner map.'
                    : 'Every gate opened and every garden is folded away. Brisk feet and star detours push the score higher.'}
                </p>
                <div className="game-end__stats">
                  <div className="game-end__stat">
                    <span>Points</span>
                    <strong>{formatNumber(result.points)}</strong>
                  </div>
                  <div className="game-end__stat">
                    <span>Time</span>
                    <strong>{formatClock(result.seconds)}</strong>
                  </div>
                  <div className="game-end__stat">
                    <span>Stars</span>
                    <strong>
                      {result.stars} / {result.possibleStars}
                    </strong>
                  </div>
                </div>
                <div className="game-actions game-actions--center">
                  <button type="button" className="btn btn--coral btn--lg" onClick={() => startRound(difficulty)}>
                    <RotateCcw size={17} aria-hidden="true" /> Fold a new round
                  </button>
                </div>
                <p className="game-end__note">Each round deals three fresh, procedurally folded gardens.</p>
              </div>
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}

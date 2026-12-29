import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { ArrowLeft, ArrowRight, ChevronsDown, Play, RotateCcw } from 'lucide-react';
import Matter from 'matter-js';
import { useGame } from '../GameContext';
import { useGameSession } from '../useGameSession';
import { clamp, isTypingTarget, mulberry32, roundRect, type GameProps } from '../types';
import { useGameProgress } from '../../lib/store';
import { formatNumber } from '../../lib/format';
import { GameArtwork } from '../../components/GameArtwork';
import { fillPoly, readPalette, syncCanvas, withAlpha, type CanvasPalette } from '../canvas';
import {
  STACK_PIECES,
  formatStackLabel,
  isCleanLanding,
  pickPiece,
  stackPoints,
  swayAmplitude,
  swayPeriod,
  type StackPieceDef,
  type StackPieceKind,
} from './logic';
import './stack.css';

/** World y of the tabletop. The tower rises into negative space above it. */
const GY = 1000;
/** Clearance between the tower top and the bottom of the hanging piece (world units). */
const HOVER_GAP = 92;
const FIXED_H = 1 / 60;

interface Confetti {
  wx: number;
  wy: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  size: number;
  color: string;
  rot: number;
  vr: number;
  shape: 0 | 1;
}

interface PlacedBody {
  body: Matter.Body;
  kind: StackPieceKind;
  restX: number;
  restY: number;
  restAngle: number;
  grace: number;
}

interface FallingBody {
  body: Matter.Body;
  kind: StackPieceKind;
  settle: number;
  age: number;
}

interface StackRun {
  engine: Matter.Engine;
  placed: PlacedBody[];
  falling: FallingBody | null;
  piece: StackPieceKind;
  hoverX: number;
  hoverVX: number;
  t: number;
  acc: number;
  camY: number;
  camInit: boolean;
  score: number;
  count: number;
  clean: number;
  over: boolean;
  reason: 'topple' | 'miss' | null;
  reportTimer: number;
  shake: number;
  particles: Confetti[];
  rng: () => number;
}

interface StackResult {
  score: number;
  height: number;
  clean: number;
  reason: 'topple' | 'miss';
  newBest: boolean;
}

function stackZoom(W: number, H: number): number {
  return clamp(Math.min(W / 760, H / 520), 0.6, 1.12);
}

function createStackRun(): StackRun {
  const engine = Matter.Engine.create();
  engine.gravity.y = 1.12;
  engine.positionIterations = 8;
  engine.velocityIterations = 6;
  engine.constraintIterations = 2;
  const ground = Matter.Bodies.rectangle(0, GY + 400, 4000, 800, {
    isStatic: true,
    friction: 0.95,
    frictionStatic: 1,
    restitution: 0.02,
    label: 'ground',
  });
  Matter.Composite.add(engine.world, ground);
  const seed = (Date.now() ^ Math.floor(Math.random() * 0xffffffff)) >>> 0;
  const rng = mulberry32(seed);
  return {
    engine,
    placed: [],
    falling: null,
    piece: pickPiece(0, rng()),
    hoverX: 0,
    hoverVX: 0,
    t: 0,
    acc: 0,
    camY: 0,
    camInit: false,
    score: 0,
    count: 0,
    clean: 0,
    over: false,
    reason: null,
    reportTimer: 0,
    shake: 0,
    particles: [],
    rng,
  };
}

function disposeRun(run: StackRun | null): void {
  if (!run) return;
  Matter.Composite.clear(run.engine.world, false);
  Matter.Engine.clear(run.engine);
}

function supportTopOf(run: StackRun): number {
  if (run.placed.length === 0) return GY;
  return run.placed[run.placed.length - 1].body.bounds.min.y;
}

function topMostOf(run: StackRun): number {
  let top = GY;
  for (const p of run.placed) {
    if (p.body.bounds.min.y < top) top = p.body.bounds.min.y;
  }
  return top;
}

function posMod(value: number, m: number): number {
  return ((value % m) + m) % m;
}

/* ————————————————————————— Piece artwork ————————————————————————— */

function drawPieceArt(ctx: CanvasRenderingContext2D, def: StackPieceDef, pal: CanvasPalette): void {
  const { kind, w, h } = def;
  const hw = w / 2;
  const hh = h / 2;
  const lw = 2.6;

  if (kind === 'parcel') {
    ctx.fillStyle = pal.honey;
    roundRect(ctx, -hw, -hh, w, h, 5);
    ctx.fill();
    ctx.save();
    roundRect(ctx, -hw, -hh, w, h, 5);
    ctx.clip();
    ctx.fillStyle = withAlpha(pal.honeyDeep, 0.42);
    ctx.fillRect(hw - w * 0.26, -hh, w * 0.3, h);
    ctx.fillStyle = withAlpha(pal.rice, 0.5);
    ctx.fillRect(-hw, -hh, w, h * 0.22);
    ctx.fillStyle = withAlpha(pal.coral, 0.95);
    ctx.fillRect(-w * 0.08, -hh, w * 0.16, h);
    ctx.fillStyle = withAlpha(pal.paperSoft, 0.55);
    ctx.fillRect(-w * 0.08, -hh, w * 0.045, h);
    ctx.restore();
    ctx.strokeStyle = pal.ink;
    ctx.lineWidth = lw;
    roundRect(ctx, -hw, -hh, w, h, 5);
    ctx.stroke();
    // address label
    ctx.fillStyle = pal.paperSoft;
    ctx.fillRect(-hw + w * 0.13, -hh + h * 0.28, w * 0.21, h * 0.4);
    ctx.strokeStyle = withAlpha(pal.ink, 0.55);
    ctx.lineWidth = 1.2;
    ctx.strokeRect(-hw + w * 0.13, -hh + h * 0.28, w * 0.21, h * 0.4);
    ctx.beginPath();
    ctx.moveTo(-hw + w * 0.16, -hh + h * 0.4);
    ctx.lineTo(-hw + w * 0.3, -hh + h * 0.4);
    ctx.moveTo(-hw + w * 0.16, -hh + h * 0.52);
    ctx.lineTo(-hw + w * 0.27, -hh + h * 0.52);
    ctx.stroke();
    return;
  }

  if (kind === 'book') {
    // page block peeking out right and bottom
    ctx.fillStyle = pal.rice;
    roundRect(ctx, -hw + 4, -hh + 4, w - 4, h - 4, 3);
    ctx.fill();
    ctx.strokeStyle = withAlpha(pal.ink, 0.5);
    ctx.lineWidth = 1.3;
    roundRect(ctx, -hw + 4, -hh + 4, w - 4, h - 4, 3);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-hw + 8, -hh + 10);
    ctx.lineTo(hw - 1, -hh + 10);
    ctx.moveTo(-hw + 8, -hh + 14);
    ctx.lineTo(hw - 1, -hh + 14);
    ctx.stroke();
    // cover
    ctx.fillStyle = pal.sageDeep;
    roundRect(ctx, -hw, -hh, w - 6, h - 5, 4);
    ctx.fill();
    ctx.save();
    roundRect(ctx, -hw, -hh, w - 6, h - 5, 4);
    ctx.clip();
    ctx.fillStyle = withAlpha(pal.sage, 0.85);
    ctx.fillRect(-hw, -hh, w * 0.24, h);
    ctx.fillStyle = withAlpha(pal.ink, 0.34);
    ctx.fillRect(-hw + w * 0.24 - 3, -hh, 3, h);
    ctx.fillStyle = pal.honey;
    ctx.fillRect(-hw + w * 0.34, -hh + h * 0.26, w * 0.3, h * 0.44);
    ctx.restore();
    ctx.strokeStyle = pal.ink;
    ctx.lineWidth = lw;
    roundRect(ctx, -hw, -hh, w - 6, h - 5, 4);
    ctx.stroke();
    return;
  }

  if (kind === 'envelope') {
    ctx.fillStyle = pal.white;
    roundRect(ctx, -hw, -hh, w, h, 3);
    ctx.fill();
    ctx.strokeStyle = withAlpha(pal.ink, 0.6);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-hw + 3, -hh + 2);
    ctx.lineTo(0, hh * 0.24);
    ctx.lineTo(hw - 3, -hh + 2);
    ctx.moveTo(-hw + 3, hh - 2);
    ctx.lineTo(-w * 0.13, 0);
    ctx.moveTo(hw - 3, hh - 2);
    ctx.lineTo(w * 0.13, 0);
    ctx.stroke();
    ctx.fillStyle = pal.coral;
    ctx.beginPath();
    ctx.arc(0, hh * 0.3, h * 0.24, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = pal.ink;
    ctx.lineWidth = 1.3;
    ctx.stroke();
    ctx.strokeStyle = pal.ink;
    ctx.lineWidth = 2.4;
    roundRect(ctx, -hw, -hh, w, h, 3);
    ctx.stroke();
    return;
  }

  if (kind === 'box') {
    ctx.fillStyle = pal.coral;
    roundRect(ctx, -hw, -hh, w, h, 5);
    ctx.fill();
    ctx.save();
    roundRect(ctx, -hw, -hh, w, h, 5);
    ctx.clip();
    ctx.fillStyle = withAlpha(pal.coralDeep, 0.55);
    ctx.fillRect(hw - w * 0.28, -hh, w * 0.32, h);
    // lid band
    ctx.fillStyle = pal.honey;
    ctx.fillRect(-hw, -hh, w, h * 0.27);
    ctx.fillStyle = withAlpha(pal.honeyDeep, 0.5);
    ctx.fillRect(hw - w * 0.28, -hh, w * 0.32, h * 0.27);
    // ribbon
    ctx.fillStyle = withAlpha(pal.paperSoft, 0.95);
    ctx.fillRect(-w * 0.07, -hh, w * 0.14, h);
    ctx.fillStyle = pal.coralDeep;
    ctx.fillRect(-w * 0.018, -hh, w * 0.036, h);
    ctx.restore();
    ctx.strokeStyle = pal.ink;
    ctx.lineWidth = lw;
    roundRect(ctx, -hw, -hh, w, h, 5);
    ctx.stroke();
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(-hw, -hh + h * 0.27);
    ctx.lineTo(hw, -hh + h * 0.27);
    ctx.stroke();
    // ribbon bow kept inside the lid band
    const by = -hh + h * 0.16;
    fillPoly(ctx, [[0, by], [-w * 0.17, by - h * 0.1], [-w * 0.04, by + h * 0.05]], pal.honeyDeep, pal.ink, 1.6);
    fillPoly(ctx, [[0, by], [w * 0.17, by - h * 0.1], [w * 0.04, by + h * 0.05]], pal.honeyDeep, pal.ink, 1.6);
    return;
  }

  // postcard stack
  ctx.fillStyle = pal.paperDeep;
  roundRect(ctx, -hw + 5, -hh + 4, w, h, 2.5);
  ctx.fill();
  ctx.strokeStyle = withAlpha(pal.ink, 0.5);
  ctx.lineWidth = 1.5;
  roundRect(ctx, -hw + 5, -hh + 4, w, h, 2.5);
  ctx.stroke();
  ctx.fillStyle = pal.paperSoft;
  roundRect(ctx, -hw + 2.5, -hh + 2, w, h, 2.5);
  ctx.fill();
  ctx.strokeStyle = withAlpha(pal.ink, 0.65);
  roundRect(ctx, -hw + 2.5, -hh + 2, w, h, 2.5);
  ctx.stroke();
  ctx.fillStyle = pal.white;
  roundRect(ctx, -hw, -hh, w, h, 2.5);
  ctx.fill();
  ctx.strokeStyle = pal.ink;
  ctx.lineWidth = 2.2;
  roundRect(ctx, -hw, -hh, w, h, 2.5);
  ctx.stroke();
  // stamp
  ctx.fillStyle = pal.coral;
  ctx.fillRect(hw - 23, -hh + 3, 15, 10);
  ctx.strokeStyle = pal.ink;
  ctx.lineWidth = 1.1;
  ctx.strokeRect(hw - 23, -hh + 3, 15, 10);
  // address lines + divider
  ctx.strokeStyle = withAlpha(pal.ink, 0.55);
  ctx.beginPath();
  ctx.moveTo(-hw + 11, -hh + 5);
  ctx.lineTo(hw - 38, -hh + 5);
  ctx.moveTo(-hw + 11, -hh + 10.5);
  ctx.lineTo(-hw + 54, -hh + 10.5);
  ctx.moveTo(hw - 31, -hh + 2);
  ctx.lineTo(hw - 31, hh - 2);
  ctx.stroke();
}

function drawPieceAt(
  ctx: CanvasRenderingContext2D,
  kind: StackPieceKind,
  x: number,
  y: number,
  angle: number,
  scale: number,
  pal: CanvasPalette,
): void {
  const def = STACK_PIECES[kind];
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(scale, scale);
  // soft shadow
  ctx.save();
  ctx.translate(3, 5);
  ctx.fillStyle = withAlpha(pal.ink, 0.15);
  roundRect(ctx, -def.w / 2, -def.h / 2, def.w, def.h, 6);
  ctx.fill();
  ctx.restore();
  drawPieceArt(ctx, def, pal);
  ctx.restore();
}

/* ————————————————————————— Scene ————————————————————————— */

function drawStack(
  ctx: CanvasRenderingContext2D,
  run: StackRun,
  W: number,
  H: number,
  zoom: number,
  pal: CanvasPalette,
  reduced: boolean,
): void {
  const px = (wx: number): number => W / 2 + wx * zoom;
  const py = (wy: number): number => (wy - run.camY) * zoom;
  const def = STACK_PIECES[run.piece];
  const supportTop = supportTopOf(run);
  const hoverY = supportTop - HOVER_GAP - def.h / 2;
  const amp = swayAmplitude(run.count);
  const period = swayPeriod(run.count);
  const ph = (run.t * Math.PI * 2) / period;
  const sway = Math.sin(ph) * amp;
  const hoverWorldX = run.hoverX + sway;
  const hx = px(hoverWorldX);
  const hy = py(hoverY);
  const gsy = py(GY);

  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = pal.paper;
  ctx.fillRect(0, 0, W, H);
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, withAlpha(pal.sky, 0.62));
  sky.addColorStop(0.5, withAlpha(pal.sky, 0.2));
  sky.addColorStop(1, withAlpha(pal.honey, 0.24));
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);

  // Sun
  const sunX = W * 0.82;
  const sunY = H * 0.17;
  ctx.fillStyle = withAlpha(pal.honey, 0.92);
  ctx.beginPath();
  ctx.arc(sunX, sunY, 38, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = withAlpha(pal.honeyDeep, 0.45);
  ctx.lineWidth = 1.5;
  ctx.setLineDash([4, 8]);
  ctx.beginPath();
  ctx.arc(sunX, sunY, 52, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // Drifting folded clouds, parallax to the camera climb
  ctx.save();
  for (let i = 0; i < 4; i += 1) {
    const span = W + 320;
    const cx = posMod(i * 263 + 100 - run.t * (3 + i * 1.4), span) - 160;
    const cy = posMod(i * 127 + 90 - (run.camY - (GY - 900)) * 0.08, H * 0.56);
    const s = 0.72 + (i % 2) * 0.34;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(s, s);
    ctx.globalAlpha = 0.62;
    fillPoly(ctx, [[-70, 16], [-42, -6], [-18, -20], [4, -4], [-6, 18]], withAlpha(pal.white, 0.9));
    fillPoly(ctx, [[-6, 10], [18, -18], [46, -14], [68, 8], [34, 20], [2, 20]], withAlpha(pal.white, 0.9));
    fillPoly(ctx, [[18, -18], [46, -14], [50, 4], [28, 2], [10, 8]], withAlpha(pal.sky, 0.32));
    ctx.restore();
  }
  ctx.restore();

  const shakeX = run.shake > 0 && !reduced ? Math.sin(run.t * 78) * run.shake * 6 : 0;
  const shakeY = run.shake > 0 && !reduced ? Math.cos(run.t * 64) * run.shake * 3 : 0;
  ctx.save();
  ctx.translate(shakeX, shakeY);

  // Aiming guide (drawn before pieces so the stack covers it)
  if (!run.falling && !run.over) {
    ctx.strokeStyle = withAlpha(pal.coral, 0.55);
    ctx.lineWidth = 1.6;
    ctx.setLineDash([4, 6]);
    ctx.beginPath();
    ctx.moveTo(hx, hy + (def.h / 2) * zoom + 4);
    ctx.lineTo(hx, Math.min(gsy, py(supportTop + def.h / 2 + 20)));
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Floor sheet
  if (gsy < H + 40) {
    ctx.fillStyle = pal.sage;
    ctx.fillRect(-20, gsy, W + 40, H - gsy + 40);
    ctx.fillStyle = withAlpha(pal.sageDeep, 0.5);
    ctx.fillRect(-20, gsy + 16 * zoom, W + 40, H - gsy + 40);
    ctx.strokeStyle = withAlpha(pal.ink, 0.15);
    ctx.lineWidth = 1.2;
    const step = 78 * zoom;
    const startX = -step + ((W / 2) % step);
    ctx.beginPath();
    for (let x = startX; x < W + step; x += step) {
      ctx.moveTo(x, gsy + 18 * zoom);
      ctx.lineTo(x - 44 * zoom, gsy + 74 * zoom);
    }
    ctx.stroke();
    // Honey base strip that marks the build zone
    const bw = 520 * zoom;
    const bx = W / 2 - bw / 2;
    ctx.fillStyle = pal.honey;
    ctx.fillRect(bx, gsy, bw, 8 * zoom);
    ctx.fillStyle = withAlpha(pal.honeyDeep, 0.6);
    ctx.fillRect(bx, gsy + 5.5 * zoom, bw, 2.5 * zoom);
    // Tower contact shadow
    const shadowW = clamp(150 + run.count * 6, 150, 300) * zoom;
    ctx.fillStyle = withAlpha(pal.ink, 0.14);
    ctx.beginPath();
    ctx.ellipse(W / 2, gsy + 2, shadowW * 0.8, 7 * zoom, 0, 0, Math.PI * 2);
    ctx.fill();
    // Crisp tabletop edge
    ctx.strokeStyle = pal.ink;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(-20, gsy);
    ctx.lineTo(W + 20, gsy);
    ctx.stroke();
  }

  // Placed pieces
  for (const p of run.placed) {
    const b = p.body;
    drawPieceAt(ctx, p.kind, px(b.position.x), py(b.position.y), b.angle, zoom, pal);
  }

  // Falling piece
  if (run.falling) {
    const b = run.falling.body;
    drawPieceAt(ctx, run.falling.kind, px(b.position.x), py(b.position.y), b.angle, zoom, pal);
  }

  // Hanging piece and cable
  if (!run.falling && !run.over) {
    const topEdge = hy - (def.h / 2) * zoom;
    ctx.strokeStyle = withAlpha(pal.ink, 0.75);
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(hx, 26);
    ctx.lineTo(hx, topEdge - 7);
    ctx.stroke();
    fillPoly(ctx, [[hx - 5.5, topEdge - 9], [hx + 5.5, topEdge - 9], [hx, topEdge + 1]], pal.honeyDeep, pal.ink, 1.4);
    // gentle hover bob
    const bob = reduced ? 0 : Math.sin(run.t * 2.4) * 1.5 * zoom;
    drawPieceAt(ctx, run.piece, hx, hy + bob, 0, zoom, pal);
  }

  // Confetti
  for (const p of run.particles) {
    const a = clamp(p.life / p.max, 0, 1);
    ctx.save();
    ctx.globalAlpha = a;
    ctx.translate(px(p.wx), py(p.wy));
    ctx.rotate(p.rot);
    if (p.shape === 0) {
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.size * zoom * 0.5, -p.size * zoom * 0.5, p.size * zoom, p.size * zoom);
    } else {
      fillPoly(ctx, [[0, -p.size * zoom * 0.62], [p.size * zoom * 0.56, p.size * zoom * 0.46], [-p.size * zoom * 0.56, p.size * zoom * 0.46]], p.color);
    }
    ctx.restore();
  }
  ctx.restore();

  // Crane gantry across the top
  ctx.fillStyle = pal.honey;
  ctx.fillRect(0, 0, W, 15);
  ctx.fillStyle = withAlpha(pal.honeyDeep, 0.7);
  ctx.fillRect(0, 11, W, 4);
  ctx.strokeStyle = pal.ink;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, 15);
  ctx.lineTo(W, 15);
  ctx.stroke();
  ctx.strokeStyle = withAlpha(pal.ink, 0.28);
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  for (let x = 12; x < W; x += 34) {
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 17, 11);
  }
  ctx.stroke();
  if (!run.over) {
    ctx.save();
    ctx.translate(hx, 18);
    fillPoly(ctx, [[-14, -3], [14, -3], [9, 11], [-9, 11]], pal.coral, pal.ink, 2);
    ctx.fillStyle = pal.paperSoft;
    ctx.beginPath();
    ctx.arc(0, 4, 2.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

/* ————————————————————————— Component ————————————————————————— */

export default function StackGame({ autoStart = false }: GameProps) {
  const { phase, paused, sfx, recordScore, setPhase, reducedMotion } = useGame();
  const progress = useGameProgress('stack');
  useGameSession(phase, paused);

  const [hud, setHud] = useState({ score: 0, height: 0, clean: 0 });
  const [result, setResult] = useState<StackResult | null>(null);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const runRef = useRef<StackRun | null>(null);
  const palRef = useRef<CanvasPalette>(readPalette());
  const inputRef = useRef({ left: false, right: false });
  const progressRef = useRef(progress);
  const sfxRef = useRef(sfx);
  const reducedRef = useRef(reducedMotion);
  const autoStartedRef = useRef(false);

  useEffect(() => {
    progressRef.current = progress;
  }, [progress]);

  useEffect(() => {
    sfxRef.current = sfx;
  }, [sfx]);

  useEffect(() => {
    reducedRef.current = reducedMotion;
  }, [reducedMotion]);

  const startRun = useCallback(() => {
    disposeRun(runRef.current);
    runRef.current = createStackRun();
    palRef.current = readPalette();
    inputRef.current = { left: false, right: false };
    setHud({ score: 0, height: 0, clean: 0 });
    setResult(null);
    setPhase('playing');
    sfx('page');
  }, [setPhase, sfx]);

  useEffect(() => {
    if (!autoStart || autoStartedRef.current) return;
    autoStartedRef.current = true;
    startRun();
  }, [autoStart, startRun]);

  // Release every Matter.js structure when the table is left.
  useEffect(
    () => () => {
      disposeRun(runRef.current);
      runRef.current = null;
      inputRef.current = { left: false, right: false };
    },
    [],
  );

  const dropPiece = useCallback(() => {
    const run = runRef.current;
    if (!run || run.over || run.falling || phase !== 'playing' || paused) return;
    const def = STACK_PIECES[run.piece];
    const supportTop = supportTopOf(run);
    const hoverY = supportTop - HOVER_GAP - def.h / 2;
    const amp = swayAmplitude(run.count);
    const period = swayPeriod(run.count);
    const ph = (run.t * Math.PI * 2) / period;
    const sway = Math.sin(ph) * amp;
    const swayVX = Math.cos(ph) * amp * ((Math.PI * 2) / period);
    const body = Matter.Bodies.rectangle(run.hoverX + sway, hoverY, def.w, def.h, {
      density: def.density,
      friction: 0.62,
      frictionStatic: 0.85,
      restitution: 0.02,
      frictionAir: 0.012,
      slop: 0.02,
      label: 'piece',
    });
    Matter.Body.setVelocity(body, { x: (swayVX * 0.4) / 60, y: 0 });
    Matter.Composite.add(run.engine.world, body);
    run.falling = { body, kind: run.piece, settle: 0, age: 0 };
    sfx('drop');
  }, [paused, phase, sfx]);

  // Keyboard controls.
  useEffect(() => {
    if (phase !== 'playing' || paused) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return;
      if (isTypingTarget(event.target)) return;
      if (event.code === 'ArrowLeft' || event.code === 'KeyA') {
        event.preventDefault();
        inputRef.current.left = true;
      } else if (event.code === 'ArrowRight' || event.code === 'KeyD') {
        event.preventDefault();
        inputRef.current.right = true;
      } else if (event.code === 'Space' || event.code === 'ArrowDown' || event.code === 'KeyS') {
        event.preventDefault();
        if (!event.repeat) dropPiece();
      }
    };
    const onKeyUp = (event: KeyboardEvent) => {
      if (event.code === 'ArrowLeft' || event.code === 'KeyA') inputRef.current.left = false;
      else if (event.code === 'ArrowRight' || event.code === 'KeyD') inputRef.current.right = false;
    };
    const onBlur = () => {
      inputRef.current = { left: false, right: false };
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      inputRef.current = { left: false, right: false };
    };
  }, [paused, phase, dropPiece]);

  // Main loop: fixed-step Matter.js physics, camera follow, render.
  useEffect(() => {
    if (phase !== 'playing' || paused) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    if (!runRef.current) runRef.current = createStackRun();
    const run = runRef.current;

    let raf = 0;
    let last = performance.now();
    let disposed = false;
    let reported = false;

    const emitConfetti = (x: number, y: number, colors: string[], count: number, power: number): void => {
      for (let i = 0; i < count; i += 1) {
        if (run.particles.length > 150) run.particles.shift();
        const angle = -Math.PI * (0.15 + run.rng() * 0.7);
        const speed = (0.4 + run.rng() * 0.8) * power;
        run.particles.push({
          wx: x + (run.rng() - 0.5) * 70,
          wy: y + (run.rng() - 0.5) * 8,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          life: 0.5 + run.rng() * 0.45,
          max: 0.95,
          size: 5 + run.rng() * 6,
          color: colors[Math.floor(run.rng() * colors.length)] ?? colors[0],
          rot: run.rng() * 6,
          vr: (run.rng() - 0.5) * 12,
          shape: run.rng() > 0.5 ? 1 : 0,
        });
      }
    };

    const triggerOver = (reason: 'topple' | 'miss', delay: number, x: number, y: number): void => {
      if (run.over) return;
      run.over = true;
      run.reason = reason;
      run.reportTimer = delay;
      run.falling = null;
      run.shake = 1;
      sfxRef.current('lose');
      const pal = palRef.current;
      emitConfetti(x, y, [pal.coral, pal.honey, pal.sage, pal.paperSoft], 26, 320);
    };

    const finalizeFall = (f: FallingBody): void => {
      const body = f.body;
      const def = STACK_PIECES[f.kind];
      const groundContact = body.bounds.max.y > GY - 7;
      if (run.count > 0 && groundContact) {
        triggerOver('miss', 0.65, body.position.x, body.position.y);
        return;
      }
      const supportX = run.placed.length > 0 ? run.placed[run.placed.length - 1].body.position.x : 0;
      const offset = body.position.x - supportX;
      const clean = isCleanLanding(offset);
      run.score += stackPoints(def, run.count, offset);
      run.count += 1;
      if (clean) run.clean += 1;
      run.placed.push({
        body,
        kind: f.kind,
        restX: body.position.x,
        restY: body.position.y,
        restAngle: body.angle,
        grace: 0.85,
      });
      run.falling = null;
      run.piece = pickPiece(run.count, run.rng());
      run.hoverX = 0;
      run.hoverVX = 0;
      run.shake = Math.max(run.shake, def.density >= 0.0013 ? 0.42 : 0.2);
      const pal = palRef.current;
      emitConfetti(
        body.position.x,
        body.position.y - def.h * 0.3,
        clean ? [pal.honey, pal.honeyDeep, pal.white, pal.paperSoft] : [pal.paperSoft, pal.paperEdge, pal.honey],
        clean ? 18 : 10,
        clean ? 190 : 130,
      );
      sfxRef.current(clean ? 'place' : 'thud');
      setHud({ score: run.score, height: run.count, clean: run.clean });
    };

    const stepPhysics = (h: number): void => {
      Matter.Engine.update(run.engine, h * 1000);
      if (run.falling) {
        const f = run.falling;
        f.age += h;
        const b = f.body;
        if (f.age > 0.12 && b.speed < 0.2 && b.angularSpeed < 0.03) f.settle += h;
        else f.settle = Math.max(0, f.settle - h);
        if (f.settle >= 0.28 || f.age > 4.2) finalizeFall(f);
      }
      if (!run.over) {
        for (const p of run.placed) {
          if (p.grace > 0) {
            p.grace -= h;
            continue;
          }
          const b = p.body;
          if (
            b.position.y > p.restY + 48 ||
            Math.abs(b.position.x - p.restX) > 92 ||
            Math.abs(b.angle - p.restAngle) > 0.78
          ) {
            triggerOver('topple', 0.95, b.position.x, b.position.y);
            break;
          }
        }
      } else if (run.reportTimer > 0) {
        run.reportTimer -= h;
      }
    };

    const report = (): void => {
      const height = run.count;
      const score = run.score;
      const prev = progressRef.current;
      const prevExtra = prev?.extra ?? {};
      const prevBestHeight = typeof prevExtra.bestHeight === 'number' ? prevExtra.bestHeight : 0;
      const prevBestClean = typeof prevExtra.bestClean === 'number' ? prevExtra.bestClean : 0;
      const newBest = score > (prev?.bestScore ?? 0);
      recordScore(score, {
        label: formatStackLabel(score, height),
        extra: {
          bestHeight: Math.max(prevBestHeight, height),
          bestClean: Math.max(prevBestClean, run.clean),
        },
        extraDelta: { drops: 1, pieces: height },
      });
      setResult({ score, height, clean: run.clean, reason: run.reason ?? 'topple', newBest });
      setPhase('ended');
    };

    const frame = (now: number): void => {
      if (disposed) return;
      const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
      last = now;
      const { w: W, h: H } = syncCanvas(canvas, ctx);
      const zoom = stackZoom(W, H);
      const viewH = H / zoom;

      // Crane trolley control.
      const inp = inputRef.current;
      const dir = (inp.right ? 1 : 0) - (inp.left ? 1 : 0);
      const wantVX = run.over || run.falling ? 0 : dir * 195;
      run.hoverVX += (wantVX - run.hoverVX) * Math.min(1, dt * 11);
      if (!run.over && !run.falling) {
        run.hoverX += run.hoverVX * dt;
        if (run.hoverX > 235) {
          run.hoverX = 235;
          run.hoverVX = Math.min(0, run.hoverVX);
        } else if (run.hoverX < -235) {
          run.hoverX = -235;
          run.hoverVX = Math.max(0, run.hoverVX);
        }
      }
      run.t += dt;

      // Confetti & shake decay.
      for (const p of run.particles) {
        p.wx += p.vx * dt;
        p.wy += p.vy * dt;
        p.vy += 820 * dt;
        p.vx *= Math.max(0, 1 - dt * 0.5);
        p.rot += p.vr * dt;
        p.life -= dt;
      }
      if (run.particles.length > 0) run.particles = run.particles.filter((p) => p.life > 0);
      if (run.shake > 0) run.shake = Math.max(0, run.shake - dt * 2.2);

      // Fixed-step physics.
      run.acc += dt;
      let steps = 0;
      while (run.acc >= FIXED_H && steps < 3 && !(run.over && run.reportTimer <= 0)) {
        run.acc -= FIXED_H;
        steps += 1;
        stepPhysics(FIXED_H);
      }
      if (steps >= 3) run.acc = 0;

      // Camera follows the crane once the tower climbs.
      const supportTop = supportTopOf(run);
      const hoverY = supportTop - HOVER_GAP - STACK_PIECES[run.piece].h / 2;
      const camLow = GY - 0.86 * viewH;
      const camFollow = Math.min(hoverY - 0.2 * viewH, topMostOf(run) - 0.08 * viewH);
      const camTarget = Math.min(camLow, camFollow);
      if (!run.camInit) {
        run.camY = camTarget;
        run.camInit = true;
      } else {
        run.camY += (camTarget - run.camY) * Math.min(1, dt * 4.5);
      }

      drawStack(ctx, run, W, H, zoom, palRef.current, reducedRef.current);

      if (run.over && run.reportTimer <= 0 && !reported) {
        reported = true;
        report();
        return;
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
    };
  }, [paused, phase, recordScore, setPhase]);

  const onCanvasPointerDown = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    event.preventDefault();
    dropPiece();
  };

  const holdButton = (side: 'left' | 'right') => ({
    onPointerDown: (event: ReactPointerEvent<HTMLButtonElement>) => {
      event.preventDefault();
      try {
        event.currentTarget.setPointerCapture(event.pointerId);
      } catch {
        // Pointer capture is best-effort.
      }
      if (phase === 'playing' && !paused) inputRef.current[side] = true;
    },
    onPointerUp: () => {
      inputRef.current[side] = false;
    },
    onPointerCancel: () => {
      inputRef.current[side] = false;
    },
    onLostPointerCapture: () => {
      inputRef.current[side] = false;
    },
  });

  const bestScore = progress?.bestScore ?? 0;
  const bestHeight = typeof progress?.extra.bestHeight === 'number' ? progress.extra.bestHeight : 0;

  const titleScreen = (
    <div className="game-screen">
      <div className="game-poster title-split stack-title">
        <div className="title-split__art art-leaf stack-title__leaf">
          <div className="art-leaf__scene">
            <GameArtwork id="stack" />
          </div>
          <div className="art-leaf__body">
            <p className="art-leaf__caption">Parcels, ledgers and letters, balanced one on another.</p>
            <div className="art-leaf__chips">
              <span>Sway the crane</span>
              <span>Drop gently</span>
              <span>Beat gravity</span>
            </div>
          </div>
        </div>

        <div className="title-split__copy">
          <span className="eyebrow">Plate 06 · Arcade · 1 player</span>
          <h2 className="game-poster__title">
            Paper <em>Stack</em>
          </h2>
          <p className="game-poster__tagline">Build it high. Let it lean.</p>
          <p className="game-poster__lead">
            A swaying crane lowers parcels, ledgers and envelopes onto the tabletop. Shift the trolley,
            wait for the sway to pass, and release. Every piece you land counts — and gravity is patient.
          </p>

          <ol className="game-poster__steps">
            <li>
              <span>01</span> Hold ← → or A D to slide the crane. Each piece arrives hanging from the centre.
            </li>
            <li>
              <span>02</span> Press Space or ↓ to drop it. The orange guide line shows where it will land.
            </li>
            <li>
              <span>03</span> Clean, centred landings earn a bonus. Topple the tower or miss the stack and the round ends.
            </li>
          </ol>

          <div className="game-actions">
            <button type="button" className="btn btn--coral btn--lg" onClick={startRun}>
              <Play size={18} fill="currentColor" aria-hidden="true" /> Load the crane
            </button>
            <span className="game-note" style={{ marginTop: 0 }}>
              Keyboard: ← → sway, Space drop · Touch: hold the pads, tap Drop
            </span>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="stack-game" data-accent="honey">
      {phase === 'title' ? (
        titleScreen
      ) : (
        <>
          <canvas
            ref={canvasRef}
            className="stack-canvas"
            aria-label="Paper Stack play field: a crane lowers paper pieces onto a growing tower"
            onPointerDown={onCanvasPointerDown}
          />

          <div className="stack-hud" aria-hidden="true">
            <div className="stack-hud__group">
              <span className="stack-stat">
                <span>Pieces</span>
                <strong>{hud.height}</strong>
              </span>
              <span className="stack-stat">
                <span>Score</span>
                <strong>{formatNumber(hud.score)}</strong>
              </span>
            </div>
            {bestScore > 0 ? (
              <span className="stack-best">
                Best {formatNumber(bestScore)} pts{bestHeight > 0 ? ` · ${bestHeight} high` : ''}
              </span>
            ) : null}
          </div>

          <div className="stack-controls">
            <div className="stack-controls__sway">
              <button type="button" className="stack-btn" aria-label="Sway crane left" {...holdButton('left')}>
                <ArrowLeft size={22} aria-hidden="true" />
              </button>
              <button type="button" className="stack-btn" aria-label="Sway crane right" {...holdButton('right')}>
                <ArrowRight size={22} aria-hidden="true" />
              </button>
            </div>
            <button
              type="button"
              className="stack-btn stack-btn--drop"
              aria-label="Drop the hanging piece"
              onPointerDown={(event) => {
                event.preventDefault();
                dropPiece();
              }}
            >
              <ChevronsDown size={24} aria-hidden="true" />
              <span>Drop</span>
            </button>
          </div>

          <p className="sr-only" aria-live="polite">
            {hud.height} pieces stacked, {hud.score} points.
          </p>

          {phase === 'ended' && result ? (
            <div className="game-end" role="dialog" aria-modal="true" aria-labelledby="stack-end-title">
              <div className="game-end__sheet">
                <span className="stamp game-end__stamp">{result.newBest ? 'Best' : 'Crane'}</span>
                <span className="eyebrow">
                  {result.reason === 'miss' ? 'The piece slid off' : 'The tower came down'}
                </span>
                <h2 id="stack-end-title">
                  {result.reason === 'miss' ? 'Off the stack.' : 'The tower folds.'}
                </h2>
                <p className="game-end__lead">
                  {result.reason === 'miss'
                    ? 'That piece landed on the table beside the tower instead of on top of it. Hover the guide line over the stack before releasing.'
                    : 'Gravity won this round. Wide pieces make steady footings — land them close to the centre and let the tower settle before the next drop.'}
                </p>
                <div className="game-end__stats">
                  <div className="game-end__stat">
                    <span>Pieces</span>
                    <strong>{result.height}</strong>
                  </div>
                  <div className="game-end__stat">
                    <span>Score</span>
                    <strong>{formatNumber(result.score)}</strong>
                  </div>
                  <div className="game-end__stat">
                    <span>Clean drops</span>
                    <strong>{result.clean}</strong>
                  </div>
                </div>
                <div className="game-actions game-actions--center">
                  <button type="button" className="btn btn--coral btn--lg" onClick={startRun}>
                    <RotateCcw size={17} aria-hidden="true" /> Build again
                  </button>
                </div>
                <p className="game-end__note">Each landed piece is scored from its paper value, your height and a clean-centre bonus.</p>
              </div>
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}

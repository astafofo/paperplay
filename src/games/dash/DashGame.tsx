import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { ArrowDown, ArrowUp, Play, RotateCcw } from 'lucide-react';
import { useGame } from '../GameContext';
import { useGameSession } from '../useGameSession';
import { clamp, isTypingTarget, mulberry32, type GameProps, type SfxName } from '../types';
import { useGameProgress } from '../../lib/store';
import { formatNumber } from '../../lib/format';
import { GameArtwork } from '../../components/GameArtwork';
import {
  drawPaperCrane,
  fillPoly,
  hash01,
  readPalette,
  syncCanvas,
  withAlpha,
  type CanvasPalette,
} from '../canvas';
import {
  DASH_DOUBLE_JUMP,
  DASH_GRAVITY,
  DASH_JUMP,
  DASH_TUCK_TIME,
  boxesOverlap,
  dashSpeedWorld,
  foxBox,
  metresFromWorld,
  obstacleBox,
  scoreDashRun,
  type DashObstacle,
  type DashObstacleKind,
} from './logic';
import './dash.css';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  size: number;
  color: string;
  rot: number;
  vr: number;
  grav: number;
  shape: 0 | 1;
}

interface DashState {
  t: number;
  distW: number;
  metres: number;
  speedW: number;
  foxY: number;
  foxVY: number;
  onGround: boolean;
  jumps: number;
  tuckTimer: number;
  runPhase: number;
  dustTimer: number;
  obstacles: DashObstacle[];
  particles: Particle[];
  nextSpawnAt: number;
  nextId: number;
  rng: () => number;
  cranes: number;
  hudTimer: number;
  over: boolean;
  reported: boolean;
  shake: number;
  /** Latest stage geometry, shared between step, crash burst and UI inputs. */
  groundY: number;
  px: number;
  u: number;
}

interface DashResult {
  metres: number;
  cranes: number;
  score: number;
  newBest: boolean;
}

function createState(): DashState {
  const seed = (Date.now() ^ Math.floor(Math.random() * 0xffffffff)) >>> 0;
  return {
    t: 0,
    distW: 0,
    metres: 0,
    speedW: dashSpeedWorld(0),
    foxY: 0,
    foxVY: 0,
    onGround: true,
    jumps: 0,
    tuckTimer: 0,
    runPhase: 0,
    dustTimer: 0,
    obstacles: [],
    particles: [],
    nextSpawnAt: 470,
    nextId: 1,
    rng: mulberry32(seed),
    cranes: 0,
    hudTimer: 0,
    over: false,
    reported: false,
    shake: 0,
    groundY: 0,
    px: 0,
    u: 1,
  };
}

const U = (W: number, H: number): number => clamp(Math.min(W / 860, H / 560), 0.62, 1.18);
const groundLine = (H: number): number => H - clamp(H * 0.2, 86, 150);
const foxLine = (W: number): number => clamp(W * 0.2, 74, 190);

function addParticle(g: DashState, particle: Particle): void {
  if (g.particles.length > 160) g.particles.shift();
  g.particles.push(particle);
}

function dustPuff(g: DashState, x: number, y: number, u: number, pal: CanvasPalette, count: number, spread = 1): void {
  for (let i = 0; i < count; i += 1) {
    const dir = g.rng();
    addParticle(g, {
      x: x + (dir - 0.5) * 18 * u,
      y: y - dir * 5 * u,
      vx: (-40 - g.rng() * 70) * u * spread,
      vy: (-20 - g.rng() * 55) * u,
      life: 0.35 + g.rng() * 0.25,
      max: 0.6,
      size: (3 + g.rng() * 4) * u,
      color: dir > 0.5 ? pal.paperSoft : pal.honey,
      rot: g.rng() * 3,
      vr: (g.rng() - 0.5) * 9,
      grav: 120 * u,
      shape: 0,
    });
  }
}

function burst(
  g: DashState,
  x: number,
  y: number,
  u: number,
  colors: string[],
  count: number,
  power: number,
): void {
  for (let i = 0; i < count; i += 1) {
    const angle = g.rng() * Math.PI * 2;
    const speed = (0.35 + g.rng() * 0.65) * power * u;
    addParticle(g, {
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 40 * u,
      life: 0.45 + g.rng() * 0.4,
      max: 0.85,
      size: (4 + g.rng() * 5) * u,
      color: colors[Math.floor(g.rng() * colors.length)] ?? colors[0],
      rot: g.rng() * 6,
      vr: (g.rng() - 0.5) * 12,
      grav: 520 * u,
      shape: g.rng() > 0.45 ? 1 : 0,
    });
  }
}

function spawnWave(g: DashState, W: number, u: number): number {
  const m = g.metres;
  const x = W + 64 * u;
  const rng = g.rng;
  const add = (kind: DashObstacleKind, xPos: number, w: number, h: number, heightAbove?: number) => {
    g.nextId += 1;
    g.obstacles.push({ id: g.nextId, kind, x: xPos, w, h, heightAbove, phase: rng() * Math.PI * 2 });
  };
  const dims = (kind: 'rock' | 'stump' | 'crate'): [number, number] => {
    if (kind === 'rock') return [38 * u, 30 * u];
    if (kind === 'stump') return [34 * u, 52 * u];
    return [42 * u, 44 * u];
  };
  const groundPick = (): 'rock' | 'stump' | 'crate' => {
    const r = rng();
    return r < 0.42 ? 'rock' : r < 0.74 ? 'stump' : 'crate';
  };
  const addGround = (kind: 'rock' | 'stump' | 'crate', xPos: number) => {
    const [w, h] = dims(kind);
    add(kind, xPos, w, h);
  };
  const crane = (xPos: number, heightAbove: number) => add('crane', xPos, 28 * u, 28 * u, heightAbove * u);

  // Opening metres: single ground obstacles and gentle crane hops.
  if (m < 36) {
    if (rng() < 0.4) {
      crane(x, 84);
      crane(x + 44 * u, 124);
      if (rng() < 0.5) crane(x + 88 * u, 84);
    } else {
      addGround(groundPick(), x);
    }
    return 0.15;
  }

  const roll = rng();

  // Hanging washi banner: tuck under it, then maybe jump for a crane.
  if (roll < 0.2) {
    add('banner', x, 60 * u, 40 * u);
    if (rng() < 0.55) crane(x + 132 * u, 82);
    return 0.45;
  }

  // Crane arcs: a hop of three, sometimes followed by a low rock.
  if (roll < 0.4) {
    crane(x, 86);
    crane(x + 46 * u, 128);
    crane(x + 92 * u, 86);
    if (m > 60 && rng() < 0.45) addGround('rock', x + 220 * u);
    return 0.25;
  }

  // Twin ground obstacles: clear both in one long jump or a double fold.
  if (roll < 0.58 && m > 70) {
    const first = rng() < 0.5 ? 'rock' : 'stump';
    addGround(first, x);
    addGround('rock', x + (first === 'stump' ? 118 : 104) * u);
    return 0.3;
  }

  // Single ground obstacle, sometimes with a crane floating over its peak.
  const kind = groundPick();
  addGround(kind, x);
  if (rng() < 0.45) crane(x + 6 * u, 134);
  return 0.1;
}

function crash(g: DashState, u: number, pal: CanvasPalette, sfx: (name: SfxName) => void): void {
  if (g.over) return;
  g.over = true;
  g.shake = 1;
  sfx('hit');
  burst(g, g.px + 6 * u, g.groundY - g.foxY - 34 * u, u, [pal.coral, pal.coralDeep, pal.honey, pal.paperSoft], 26, 300);
}

function stepDash(
  g: DashState,
  dt: number,
  W: number,
  H: number,
  u: number,
  pal: CanvasPalette,
  sfx: (name: SfxName) => void,
): void {
  const groundY = groundLine(H);
  const px = foxLine(W);
  g.groundY = groundY;
  g.px = px;
  g.u = u;

  g.t += dt;
  g.speedW = dashSpeedWorld(g.metres);
  g.distW += g.speedW * dt;
  g.metres = metresFromWorld(g.distW);
  const dx = g.speedW * u * dt;

  // Tuck timer & fox vertical motion.
  if (g.tuckTimer > 0) g.tuckTimer = Math.max(0, g.tuckTimer - dt);
  if (!g.onGround) {
    g.foxVY += DASH_GRAVITY * u * dt;
    g.foxY += g.foxVY * dt;
    if (g.foxY <= 0) {
      g.foxY = 0;
      g.foxVY = 0;
      g.onGround = true;
      g.jumps = 0;
      dustPuff(g, px - 8 * u, groundY, u, pal, 4, 0.8);
    }
  }
  const tucking = g.tuckTimer > 0 && g.onGround;
  if (g.onGround) {
    g.runPhase += dt * (motionRate(g.speedW, tucking));
    g.dustTimer -= dt;
    if (g.dustTimer <= 0) {
      g.dustTimer = tucking ? 0.05 : 0.075;
      dustPuff(g, px - (tucking ? 18 : 12) * u, groundY, u, pal, 1, tucking ? 1.4 : 0.8);
    }
  }

  // Spawn waves as the world distance passes each mark.
  let guard = 0;
  while (g.distW >= g.nextSpawnAt && guard < 3) {
    guard += 1;
    const extra = spawnWave(g, W, u);
    const speedNow = dashSpeedWorld(g.metres);
    g.nextSpawnAt = g.distW + speedNow * (0.92 + g.rng() * 0.55 + extra);
  }

  // Move obstacles and resolve collisions.
  const fox = foxBox(px, groundY, g.foxY, u, tucking);
  const hitBox = {
    x: fox.x + 6 * u,
    y: fox.y + (tucking ? 2 : 5) * u,
    w: fox.w - 12 * u,
    h: fox.h - (tucking ? 4 : 7) * u,
  };
  for (const ob of g.obstacles) {
    ob.x -= dx;
    if (ob.kind === 'crane') {
      if (ob.collected) continue;
      const cx = ob.x;
      const cy = groundY - (ob.heightAbove ?? 90 * u);
      const crate = {
        x: cx + ob.w * 0.05,
        y: cy - ob.h * 0.45,
        w: ob.w * 0.9,
        h: ob.h * 0.9,
      };
      if (boxesOverlap(hitBox, crate)) {
        ob.collected = true;
        g.cranes += 1;
        sfx('collect');
        burst(g, cx + ob.w / 2, cy, u, [pal.honey, pal.honeyDeep, pal.paperSoft], 9, 150);
      }
      continue;
    }
    if (g.over) continue;
    const box = obstacleBox(ob, groundY);
    const inset = ob.kind === 'banner' ? 0 : 4 * u;
    const hazard = {
      x: box.x + inset,
      y: box.y,
      w: box.w - inset * 2,
      h: box.h,
    };
    if (boxesOverlap(hitBox, hazard)) {
      crash(g, u, pal, sfx);
      break;
    }
  }
  g.obstacles = g.obstacles.filter((ob) => ob.x + ob.w > -90 * u && (!ob.collected || ob.kind !== 'crane' || ob.x + 80 * u > -100));

  // Particles.
  for (const p of g.particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += p.grav * dt;
    p.life -= dt;
    p.rot += p.vr * dt;
  }
  if (g.particles.length > 0) g.particles = g.particles.filter((p) => p.life > 0);
  if (g.shake > 0) g.shake = Math.max(0, g.shake - dt * 2.4);
}

function motionRate(speedW: number, tucking: boolean): number {
  return (speedW / 42) * (tucking ? 1.35 : 1);
}

/* ————————————————————————— Drawing ————————————————————————— */

function drawRidge(
  ctx: CanvasRenderingContext2D,
  offset: number,
  period: number,
  baseY: number,
  minH: number,
  maxH: number,
  light: string,
  shade: string,
  seed: number,
  bottomY: number,
  W: number,
): void {
  const k0 = Math.floor(offset / period) - 1;
  const k1 = k0 + Math.ceil(W / period) + 3;
  for (let k = k0; k <= k1; k += 1) {
    const left = k * period - offset;
    const right = left + period;
    const peakX = left + period * (0.36 + hash01(seed, k) * 0.26);
    const h = minH + hash01(seed + 19, k) * (maxH - minH);
    const top = baseY - h;
    fillPoly(
      ctx,
      [
        [left, bottomY],
        [left, baseY],
        [peakX, top],
        [peakX, bottomY],
      ],
      light,
    );
    fillPoly(
      ctx,
      [
        [peakX, top],
        [right, baseY],
        [right, bottomY],
        [peakX, bottomY],
      ],
      shade,
    );
    ctx.strokeStyle = withAlpha(shade, 0.85);
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(peakX, top);
    ctx.lineTo(peakX + (right - peakX) * 0.42, baseY - 2);
    ctx.stroke();
  }
}

function drawCloud(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  s: number,
  light: string,
  shade: string,
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s / 70, s / 70);
  fillPoly(ctx, [[-86, 14], [-52, -8], [-26, -22], [-2, -6], [-16, 16]], light);
  fillPoly(ctx, [[-8, 8], [16, -20], [48, -18], [74, 6], [40, 22], [0, 22]], light);
  fillPoly(ctx, [[16, -20], [48, -18], [56, 6], [30, 4], [10, 10]], shade);
  fillPoly(ctx, [[-50, 16], [-18, 4], [24, 12], [52, 24], [4, 30], [-38, 26]], shade);
  ctx.restore();
}

function drawRock(ctx: CanvasRenderingContext2D, ob: DashObstacle, groundY: number, u: number, pal: CanvasPalette): void {
  const { x, w, h } = ob;
  const bottom = groundY + 2;
  const top = bottom - h;
  fillPoly(
    ctx,
    [
      [x, bottom],
      [x + w * 0.14, bottom - h * 0.58],
      [x + w * 0.46, top],
      [x + w * 0.78, bottom - h * 0.62],
      [x + w, bottom],
    ],
    pal.skyDeep,
  );
  fillPoly(
    ctx,
    [
      [x + w * 0.14, bottom - h * 0.58],
      [x + w * 0.46, top],
      [x + w * 0.5, bottom - h * 0.3],
      [x + w * 0.3, bottom - h * 0.16],
    ],
    pal.sky,
  );
  fillPoly(
    ctx,
    [
      [x + w * 0.46, top],
      [x + w * 0.78, bottom - h * 0.62],
      [x + w * 0.5, bottom - h * 0.3],
    ],
    withAlpha(pal.ink, 0.28),
  );
  ctx.strokeStyle = pal.ink;
  ctx.lineWidth = Math.max(1.6, 2 * u);
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(x, bottom);
  ctx.lineTo(x + w * 0.14, bottom - h * 0.58);
  ctx.lineTo(x + w * 0.46, top);
  ctx.lineTo(x + w * 0.78, bottom - h * 0.62);
  ctx.lineTo(x + w, bottom);
  ctx.stroke();
  ctx.strokeStyle = withAlpha(pal.ink, 0.34);
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(x + w * 0.46, top);
  ctx.lineTo(x + w * 0.5, bottom - h * 0.3);
  ctx.lineTo(x + w * 0.78, bottom - h * 0.62);
  ctx.moveTo(x + w * 0.5, bottom - h * 0.3);
  ctx.lineTo(x + w * 0.3, bottom - h * 0.16);
  ctx.stroke();
}

function drawStump(ctx: CanvasRenderingContext2D, ob: DashObstacle, groundY: number, u: number, pal: CanvasPalette): void {
  const { x, w, h } = ob;
  const bottom = groundY + 2;
  const top = bottom - h;
  const lw = Math.max(1.6, 2 * u);
  fillPoly(ctx, [[x + w * 0.12, bottom], [x + w * 0.2, top], [x + w * 0.82, top], [x + w * 0.9, bottom]], pal.honeyDeep);
  fillPoly(ctx, [[x + w * 0.2, top], [x + w * 0.52, top + 3], [x + w * 0.46, bottom], [x + w * 0.12, bottom]], pal.honey);
  // bark creases
  ctx.strokeStyle = withAlpha(pal.ink, 0.32);
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(x + w * 0.66, top + h * 0.14);
  ctx.lineTo(x + w * 0.7, top + h * 0.55);
  ctx.moveTo(x + w * 0.38, top + h * 0.3);
  ctx.lineTo(x + w * 0.34, top + h * 0.7);
  ctx.stroke();
  // folded top
  fillPoly(
    ctx,
    [
      [x + w * 0.16, top],
      [x + w * 0.5, top - h * 0.2],
      [x + w * 0.86, top],
      [x + w * 0.5, top + h * 0.07],
    ],
    pal.rice,
  );
  ctx.strokeStyle = withAlpha(pal.ink, 0.42);
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(x + w * 0.3, top - h * 0.015);
  ctx.lineTo(x + w * 0.5, top - h * 0.11);
  ctx.lineTo(x + w * 0.7, top - h * 0.015);
  ctx.stroke();
  // outline
  ctx.strokeStyle = pal.ink;
  ctx.lineWidth = lw;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(x + w * 0.16, top);
  ctx.lineTo(x + w * 0.12, bottom);
  ctx.moveTo(x + w * 0.86, top);
  ctx.lineTo(x + w * 0.9, bottom);
  ctx.stroke();
  fillPoly(ctx, [[x + w * 0.16, top], [x + w * 0.5, top - h * 0.2], [x + w * 0.86, top], [x + w * 0.5, top + h * 0.07]], withAlpha(pal.ink, 0), pal.ink, lw);
}

function drawCrate(ctx: CanvasRenderingContext2D, ob: DashObstacle, groundY: number, u: number, pal: CanvasPalette): void {
  const { x, w, h } = ob;
  const bottom = groundY + 2;
  const top = bottom - h;
  const lidLift = 9 * u;
  const lw = Math.max(1.6, 2 * u);
  // front face
  fillPoly(ctx, [[x, top], [x + w, top], [x + w, bottom], [x, bottom]], pal.honey);
  // side shade
  fillPoly(ctx, [[x + w * 0.72, top], [x + w, top], [x + w, bottom], [x + w * 0.72, bottom]], withAlpha(pal.honeyDeep, 0.55));
  // tape
  ctx.fillStyle = withAlpha(pal.coral, 0.92);
  ctx.fillRect(x + w * 0.42, top, w * 0.16, h);
  ctx.fillStyle = withAlpha(pal.paperSoft, 0.85);
  ctx.fillRect(x, top + h * 0.42, w, h * 0.13);
  // lid
  fillPoly(ctx, [[x, top], [x + w * 0.14, top - lidLift], [x + w, top - lidLift], [x + w, top]], pal.rice);
  fillPoly(ctx, [[x + w * 0.42, top], [x + w * 0.42 + w * 0.11, top - lidLift], [x + w * 0.58 + w * 0.11, top - lidLift], [x + w * 0.58, top]], withAlpha(pal.coral, 0.92));
  fillPoly(ctx, [[x, top], [x + w, top], [x + w, bottom], [x, bottom]], withAlpha(pal.ink, 0), pal.ink, lw);
  fillPoly(ctx, [[x, top], [x + w * 0.14, top - lidLift], [x + w, top - lidLift], [x + w, top]], withAlpha(pal.ink, 0), pal.ink, lw);
}

function drawBanner(
  ctx: CanvasRenderingContext2D,
  ob: DashObstacle,
  groundY: number,
  u: number,
  t: number,
  pal: CanvasPalette,
): void {
  const bottomY = groundY - ob.h;
  const bh = 152 * u;
  const topY = bottomY - bh;
  const x = ob.x;
  const w = ob.w;
  const lw = Math.max(1.6, 2 * u);
  ctx.save();
  ctx.translate(x + w / 2, topY);
  ctx.rotate(Math.sin(t * 2.1 + ob.phase) * 0.022);
  ctx.translate(-(x + w / 2), -topY);

  // cords up to the top of the sheet
  ctx.strokeStyle = withAlpha(pal.ink, 0.5);
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(x + w * 0.16, -10);
  ctx.lineTo(x + w * 0.16, topY - 8 * u);
  ctx.moveTo(x + w * 0.84, -10);
  ctx.lineTo(x + w * 0.84, topY - 8 * u);
  ctx.stroke();
  // wooden beam
  fillPoly(
    ctx,
    [
      [x - 10 * u, topY - 13 * u],
      [x + w + 10 * u, topY - 13 * u],
      [x + w + 6 * u, topY],
      [x - 6 * u, topY],
    ],
    pal.honeyDeep,
    pal.ink,
    lw,
  );
  // cloth
  const cloth: Array<[number, number]> = [
    [x, topY],
    [x + w, topY],
    [x + w, bottomY - 9 * u],
    [x + w * 0.5, bottomY],
    [x, bottomY - 9 * u],
  ];
  fillPoly(ctx, cloth, pal.coral);
  ctx.save();
  ctx.beginPath();
  cloth.forEach(([px, py], i) => (i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
  ctx.closePath();
  ctx.clip();
  ctx.fillStyle = withAlpha(pal.rice, 0.88);
  ctx.fillRect(x + w * 0.2, topY, w * 0.13, bh);
  ctx.fillRect(x + w * 0.66, topY, w * 0.13, bh);
  ctx.fillStyle = withAlpha(pal.coralDeep, 0.55);
  ctx.fillRect(x, topY, w * 0.2, bh);
  ctx.restore();
  fillPoly(ctx, cloth, withAlpha(pal.coral, 0), pal.ink, lw);
  // downward chevrons near the hem: the tuck cue
  ctx.strokeStyle = pal.ink;
  ctx.lineWidth = lw;
  ctx.lineJoin = 'miter';
  for (let i = 0; i < 2; i += 1) {
    const cy = bottomY - (30 - i * 11) * u;
    ctx.beginPath();
    ctx.moveTo(x + w * 0.34, cy);
    ctx.lineTo(x + w * 0.5, cy + 6 * u);
    ctx.lineTo(x + w * 0.66, cy);
    ctx.stroke();
  }
  // tassels
  fillPoly(ctx, [[x - 1 * u, bottomY - 12 * u], [x + 5 * u, bottomY - 12 * u], [x + 2 * u, bottomY + 2 * u]], pal.honey, pal.ink, 1.4);
  fillPoly(ctx, [[x + w - 5 * u, bottomY - 12 * u], [x + w + 1 * u, bottomY - 12 * u], [x + w - 2 * u, bottomY + 2 * u]], pal.honey, pal.ink, 1.4);
  ctx.restore();
}

function drawFox(
  ctx: CanvasRenderingContext2D,
  cx: number,
  footY: number,
  u: number,
  opts: { tuck: boolean; air: boolean; crashed: boolean; foxY: number; vy: number; run: number },
  pal: CanvasPalette,
): void {
  // ground shadow
  const airFactor = clamp(1 - opts.foxY / (190 * u), 0.35, 1);
  ctx.fillStyle = withAlpha(pal.ink, 0.2 * airFactor);
  ctx.beginPath();
  ctx.ellipse(cx - 2 * u, footY + 7 * u, 29 * u * airFactor, 6 * u * airFactor, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.translate(cx, footY);
  if (opts.crashed) {
    ctx.translate(0, -12 * u);
    ctx.rotate(0.55);
  } else if (opts.air) {
    ctx.rotate(clamp(opts.vy / (2700 * u), -0.17, 0.2));
  } else {
    ctx.translate(0, -Math.abs(Math.sin(opts.run)) * 2.2 * u);
    ctx.rotate(Math.sin(opts.run) * 0.035 + (opts.tuck ? 0.05 : 0));
  }
  const S = 0.58 * u;
  ctx.scale(opts.tuck ? S * 1.1 : S, opts.tuck ? S * 0.56 : S);
  ctx.translate(-50, -96);
  const P = (pts: Array<[number, number]>, fill: string, lw = 2.1, alpha = 1) => {
    ctx.save();
    ctx.globalAlpha = alpha;
    fillPoly(ctx, pts, fill, pal.ink, lw);
    ctx.restore();
  };
  // tail
  P([[18, 50], [10, 16], [34, 38]], pal.coral);
  P([[20, 44], [16, 26], [30, 38]], pal.coralDeep, 1.2, 0.45);
  // ears
  P([[44, 36], [66, 12], [78, 42]], pal.coral);
  P([[52, 36], [65, 21], [71, 38]], pal.rice, 1.2, 0.8);
  // body + face
  P([[16, 48], [42, 34], [74, 44], [86, 62], [62, 84], [42, 94], [22, 76]], pal.coral);
  P([[42, 34], [52, 66], [42, 94], [62, 84], [86, 62], [74, 44]], pal.rice);
  P([[36, 86], [58, 82], [62, 94], [42, 98]], pal.rice, 1.8);
  // features
  P([[42, 66], [50, 71], [42, 78], [35, 71]], pal.ink, 1.2);
  P([[27, 55], [34, 58], [28, 62]], pal.ink, 1.1);
  P([[65, 55], [72, 52], [71, 60]], pal.ink, 1.1);
  // creases
  ctx.strokeStyle = withAlpha(pal.ink, 0.3);
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(26, 82);
  ctx.lineTo(34, 92);
  ctx.lineTo(42, 94);
  ctx.moveTo(42, 34);
  ctx.lineTo(44, 64);
  ctx.lineTo(86, 62);
  ctx.stroke();
  ctx.restore();
}

function drawDash(ctx: CanvasRenderingContext2D, g: DashState, W: number, H: number, pal: CanvasPalette): void {
  const u = U(W, H);
  const groundY = groundLine(H);
  const px = foxLine(W);
  const tucking = g.tuckTimer > 0 && g.onGround;

  ctx.clearRect(0, 0, W, H);
  ctx.save();
  if (g.shake > 0) {
    ctx.translate(Math.sin(g.t * 74) * g.shake * 7 * u, Math.cos(g.t * 61) * g.shake * 4 * u);
  }

  // Sky
  ctx.fillStyle = pal.paper;
  ctx.fillRect(-20, -20, W + 40, H + 40);
  const sky = ctx.createLinearGradient(0, 0, 0, groundY);
  sky.addColorStop(0, withAlpha(pal.sky, 0.88));
  sky.addColorStop(0.55, withAlpha(pal.sky, 0.3));
  sky.addColorStop(1, withAlpha(pal.honey, 0.52));
  ctx.fillStyle = sky;
  ctx.fillRect(-20, -20, W + 40, groundY + 22);

  // Sun
  const sunX = W * 0.77;
  const sunY = Math.max(52 * u, groundY - 200 * u);
  ctx.save();
  ctx.fillStyle = pal.honey;
  ctx.beginPath();
  ctx.arc(sunX, sunY, 42 * u, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = withAlpha(pal.honeyDeep, 0.6);
  ctx.lineWidth = 1.5;
  ctx.setLineDash([4, 8]);
  ctx.beginPath();
  ctx.arc(sunX, sunY, 56 * u, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Clouds
  const scroll = g.distW * u;
  for (let i = 0; i < 5; i += 1) {
    const span = W + 300 * u;
    const cx = (((i * 337 * u + 120 * u - scroll * 0.06) % span) + span) % span - 150 * u;
    const cy = (34 + (i % 3) * 40) * u + 10;
    const s = (62 + (i % 2) * 28) * u;
    drawCloud(ctx, cx, cy, s, withAlpha(pal.white, 0.72), withAlpha(pal.sky, 0.3));
  }

  // Layered folded ridges
  drawRidge(ctx, scroll * 0.1, 270 * u, groundY + 3, 78 * u, 158 * u, withAlpha(pal.sky, 0.6), withAlpha(pal.skyDeep, 0.44), 11, groundY + 6, W);
  drawRidge(ctx, scroll * 0.24, 200 * u, groundY + 3, 50 * u, 104 * u, withAlpha(pal.sage, 0.68), withAlpha(pal.sageDeep, 0.52), 37, groundY + 6, W);
  drawRidge(ctx, scroll * 0.46, 156 * u, groundY + 3, 24 * u, 60 * u, pal.sage, pal.sageDeep, 59, groundY + 6, W);

  // Ground
  ctx.fillStyle = pal.sageDeep;
  ctx.fillRect(-20, groundY, W + 40, H - groundY + 20);
  ctx.fillStyle = pal.sage;
  ctx.beginPath();
  ctx.moveTo(-20, groundY);
  ctx.lineTo(W + 20, groundY);
  ctx.lineTo(W + 20, groundY + 9 * u);
  for (let x = W + 20; x >= -20; x -= 26 * u) {
    ctx.lineTo(x, groundY + (11 + Math.sin((x + scroll) / (46 * u)) * 2.4) * u);
  }
  ctx.closePath();
  ctx.fill();
  // Ground creases
  ctx.save();
  ctx.strokeStyle = withAlpha(pal.ink, 0.17);
  ctx.lineWidth = Math.max(1, 1.5 * u);
  const step = 68 * u;
  const shift = scroll % step;
  ctx.beginPath();
  for (let x = -step - shift + step; x < W + step; x += step) {
    ctx.moveTo(x, groundY + 15 * u);
    ctx.lineTo(x - 36 * u, H + 10);
  }
  ctx.stroke();
  ctx.restore();
  // Path edge line
  ctx.strokeStyle = pal.ink;
  ctx.lineWidth = Math.max(1.6, 2 * u);
  ctx.beginPath();
  ctx.moveTo(-20, groundY + 0.8);
  ctx.lineTo(W + 20, groundY + 0.8);
  ctx.stroke();
  // Grass tufts on the lit strip
  const tstep = 106 * u;
  const tsh = scroll % tstep;
  for (let x = -tstep - tsh; x < W + tstep; x += tstep) {
    const idx = Math.round((x + scroll) / tstep);
    const gx = x;
    const depth = (2 + hash01(77, idx) * 4) * u;
    const gy = groundY + (3 + hash01(91, idx) * 4) * u;
    fillPoly(ctx, [[gx, gy + 5 * u], [gx + 4.5 * u, gy - depth * 1.6], [gx + 9.5 * u, gy + 5 * u]], withAlpha(pal.sageDeep, 0.85));
  }

  // Obstacles & cranes
  for (const ob of g.obstacles) {
    if (ob.kind === 'crane') {
      if (ob.collected) continue;
      const cx = ob.x + ob.w / 2;
      const cy = groundY - (ob.heightAbove ?? 90 * u) + Math.sin(g.t * 3 + ob.phase) * 5 * u;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(Math.sin(g.t * 2 + ob.phase) * 0.12);
      drawPaperCrane(ctx, 0, 0, ob.w / 56, pal, Math.sin(g.t * 5 + ob.phase) * 3);
      ctx.restore();
    } else if (ob.kind === 'banner') {
      drawBanner(ctx, ob, groundY, u, g.t, pal);
    } else if (ob.kind === 'rock') {
      drawRock(ctx, ob, groundY, u, pal);
    } else if (ob.kind === 'stump') {
      drawStump(ctx, ob, groundY, u, pal);
    } else {
      drawCrate(ctx, ob, groundY, u, pal);
    }
  }

  // Particles behind the fox
  for (const p of g.particles) {
    const a = clamp(p.life / p.max, 0, 1);
    ctx.save();
    ctx.globalAlpha = a;
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rot);
    ctx.fillStyle = p.color;
    if (p.shape === 0) {
      ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size);
    } else {
      fillPoly(ctx, [[0, -p.size * 0.62], [p.size * 0.56, p.size * 0.46], [-p.size * 0.56, p.size * 0.46]], p.color);
    }
    ctx.restore();
  }

  // Fox
  drawFox(
    ctx,
    px,
    groundY - g.foxY,
    u,
    { tuck: tucking, air: !g.onGround, crashed: g.over, foxY: g.foxY, vy: g.foxVY, run: g.runPhase },
    pal,
  );

  ctx.restore();
}

/* ————————————————————————— Component ————————————————————————— */

export default function DashGame({ autoStart = false }: GameProps) {
  const { phase, paused, sfx, recordScore, setPhase } = useGame();
  const progress = useGameProgress('dash');
  useGameSession(phase, paused);

  const [hud, setHud] = useState({ metres: 0, cranes: 0 });
  const [result, setResult] = useState<DashResult | null>(null);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stateRef = useRef<DashState | null>(null);
  const palRef = useRef<CanvasPalette>(readPalette());
  const uRef = useRef(1);
  const progressRef = useRef(progress);
  const sfxRef = useRef(sfx);
  const autoStartedRef = useRef(false);

  useEffect(() => {
    progressRef.current = progress;
  }, [progress]);

  useEffect(() => {
    sfxRef.current = sfx;
  }, [sfx]);

  const startRun = useCallback(() => {
    stateRef.current = createState();
    palRef.current = readPalette();
    setHud({ metres: 0, cranes: 0 });
    setResult(null);
    setPhase('playing');
    sfx('page');
  }, [setPhase, sfx]);

  const pressJump = useCallback(() => {
    const g = stateRef.current;
    if (!g || g.over || phase !== 'playing' || paused) return;
    if (g.onGround || g.jumps < 2) {
      const wasGround = g.onGround;
      g.foxVY = -(wasGround ? DASH_JUMP : DASH_DOUBLE_JUMP) * uRef.current;
      g.foxY = Math.max(g.foxY, 1);
      g.onGround = false;
      g.jumps = Math.min(2, g.jumps + 1);
      g.tuckTimer = 0;
      dustPuff(g, foxLine(canvasRef.current?.clientWidth ?? 800) - 10 * uRef.current, groundLine(canvasRef.current?.clientHeight ?? 500), uRef.current, palRef.current, wasGround ? 5 : 3, 0.7);
      sfx(wasGround ? 'jump' : 'flip');
    }
  }, [paused, phase, sfx]);

  const pressTuck = useCallback(() => {
    const g = stateRef.current;
    if (!g || g.over || phase !== 'playing' || paused) return;
    if (g.onGround) {
      if (g.tuckTimer < 0.18) {
        g.tuckTimer = DASH_TUCK_TIME;
        sfx('tap');
      }
    } else {
      g.foxVY += 1100 * uRef.current;
    }
  }, [paused, phase, sfx]);

  useEffect(() => {
    if (!autoStart || autoStartedRef.current) return;
    autoStartedRef.current = true;
    stateRef.current = createState();
    palRef.current = readPalette();
    if (phase === 'title') setPhase('playing');
  }, [autoStart, phase, setPhase]);

  // Keyboard controls.
  useEffect(() => {
    if (phase !== 'playing' || paused) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return;
      if (isTypingTarget(event.target)) return;
      if (event.code === 'Space' || event.code === 'ArrowUp' || event.code === 'KeyW') {
        event.preventDefault();
        if (!event.repeat) pressJump();
      } else if (event.code === 'ArrowDown' || event.code === 'KeyS') {
        event.preventDefault();
        if (!event.repeat) pressTuck();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [paused, phase, pressJump, pressTuck]);

  // Main loop.
  useEffect(() => {
    if (phase !== 'playing' || paused) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    if (!stateRef.current) stateRef.current = createState();

    let raf = 0;
    let last = performance.now();
    let disposed = false;
    let reported = false;

    const report = (g: DashState) => {
      if (reported) return;
      reported = true;
      g.reported = true;
      const metres = g.metres;
      const cranes = g.cranes;
      const score = scoreDashRun(metres, cranes);
      const prev = progressRef.current;
      const prevExtra = prev?.extra ?? {};
      const prevBestCranes = typeof prevExtra.bestCranes === 'number' ? prevExtra.bestCranes : 0;
      const prevBestDistance = typeof prevExtra.bestDistance === 'number' ? prevExtra.bestDistance : 0;
      const newBest = score > (prev?.bestScore ?? 0);
      recordScore(score, {
        label: `${formatNumber(metres)} m · ${cranes} ${cranes === 1 ? 'crane' : 'cranes'}`,
        extra: {
          bestCranes: Math.max(prevBestCranes, cranes),
          bestDistance: Math.max(prevBestDistance, metres),
        },
        extraDelta: { runs: 1, totalCranes: cranes },
      });
      setHud({ metres, cranes });
      setResult({ metres, cranes, score, newBest });
      setPhase('ended');
    };

    const frame = (now: number) => {
      if (disposed) return;
      const g = stateRef.current;
      if (!g || g.over) return;
      const dt = Math.min(0.034, Math.max(0.001, (now - last) / 1000));
      last = now;
      const { w: W, h: H } = syncCanvas(canvas, ctx);
      const u = U(W, H);
      uRef.current = u;
      stepDash(g, dt, W, H, u, palRef.current, (name) => sfxRef.current(name));
      drawDash(ctx, g, W, H, palRef.current);

      g.hudTimer += dt;
      if (g.hudTimer >= 0.09) {
        g.hudTimer = 0;
        setHud((prevHud) =>
          prevHud.metres === g.metres && prevHud.cranes === g.cranes ? prevHud : { metres: g.metres, cranes: g.cranes },
        );
      }
      if (g.over) {
        report(g);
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
    pressJump();
  };

  const stageButton = (event: ReactPointerEvent<HTMLButtonElement>, action: 'jump' | 'tuck') => {
    event.preventDefault();
    event.stopPropagation();
    if (action === 'jump') pressJump();
    else pressTuck();
  };

  const bestScore = progress?.bestScore ?? 0;
  const bestCranes = typeof progress?.extra.bestCranes === 'number' ? progress.extra.bestCranes : 0;

  const titleScreen = (
    <div className="game-screen">
      <div className="game-poster title-split dash-title">
        <div className="title-split__art art-leaf dash-title__leaf">
          <div className="art-leaf__scene">
            <GameArtwork id="dash" />
          </div>
          <div className="art-leaf__body">
            <p className="art-leaf__caption">One fox. A valley of creases. Run.</p>
            <div className="art-leaf__chips">
              <span>Jump ×2</span>
              <span>Tuck low</span>
              <span>Gather cranes</span>
            </div>
          </div>
        </div>

        <div className="title-split__copy">
          <span className="eyebrow">Plate 03 · Arcade · 1 player</span>
          <h2 className="game-poster__title">
            Paper <em>Dash</em>
          </h2>
          <p className="game-poster__tagline">The valley quickens. Keep the fox moving.</p>
          <p className="game-poster__lead">
            Leap folded rocks and stumps, tuck under hanging washi banners, and scoop up honey-coloured
            cranes as the dusk ridges rush past. One touch folds the run.
          </p>

          <ol className="game-poster__steps">
            <li>
              <span>01</span> Space or ↑ to jump — press again in mid-air for a double fold.
            </li>
            <li>
              <span>02</span> Hold ↓ to tuck low and slip beneath hanging banners.
            </li>
            <li>
              <span>03</span> Every metre counts, and each crane adds five more. The pace climbs up to double speed.
            </li>
          </ol>

          <div className="game-actions">
            <button type="button" className="btn btn--coral btn--lg" onClick={startRun}>
              <Play size={18} fill="currentColor" aria-hidden="true" /> Start running
            </button>
            <span className="game-note" style={{ marginTop: 0 }}>
              Keyboard: Space / ↑ / ↓ · Touch: tap to jump, or use the buttons
            </span>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="dash-game" data-accent="coral">
      {phase === 'title' ? (
        titleScreen
      ) : (
        <>
          <canvas
            ref={canvasRef}
            className="dash-canvas"
            aria-label="Paper Dash play field: a folded fox running through a paper valley"
            onPointerDown={onCanvasPointerDown}
          />

          <div className="dash-hud" aria-hidden="true">
            <div className="dash-hud__group">
              <span className="dash-stat">
                <span>Distance</span>
                <strong>{hud.metres} m</strong>
              </span>
              <span className="dash-stat">
                <span>Cranes</span>
                <strong>{hud.cranes}</strong>
              </span>
            </div>
            {bestScore > 0 ? (
              <span className="dash-best">
                Best {formatNumber(bestScore)} m{bestCranes > 0 ? ` · ${bestCranes} cranes` : ''}
              </span>
            ) : null}
          </div>

          <div className="dash-controls">
            <button
              type="button"
              className="dash-btn dash-btn--tuck"
              aria-label="Tuck low"
              onPointerDown={(event) => stageButton(event, 'tuck')}
            >
              <ArrowDown size={20} aria-hidden="true" />
              <span>Tuck</span>
            </button>
            <button
              type="button"
              className="dash-btn dash-btn--jump"
              aria-label="Jump"
              onPointerDown={(event) => stageButton(event, 'jump')}
            >
              <ArrowUp size={20} aria-hidden="true" />
              <span>Jump</span>
            </button>
          </div>

          <p className="sr-only" aria-live="polite">
            {hud.metres} metres, {hud.cranes} cranes collected.
          </p>

          {phase === 'ended' && result ? (
            <div className="game-end" role="dialog" aria-modal="true" aria-labelledby="dash-end-title">
              <div className="game-end__sheet">
                <span className="stamp game-end__stamp">{result.newBest ? 'Best' : 'Oof'}</span>
                <span className="eyebrow">The run folds here</span>
                <h2 id="dash-end-title">{result.newBest ? 'A new distance.' : 'The valley wins this one.'}</h2>
                <p className="game-end__lead">
                  {result.newBest
                    ? 'Further than any fox before you on this device. The cranes will be waiting for another go.'
                    : 'A rock, a stump or a banner got in the way. Watch the hem of the banners — tuck under those.'}
                </p>
                <div className="game-end__stats">
                  <div className="game-end__stat">
                    <span>Distance</span>
                    <strong>{formatNumber(result.metres)} m</strong>
                  </div>
                  <div className="game-end__stat">
                    <span>Cranes</span>
                    <strong>{result.cranes}</strong>
                  </div>
                  <div className="game-end__stat">
                    <span>Score</span>
                    <strong>{formatNumber(result.score)}</strong>
                  </div>
                </div>
                <div className="game-actions game-actions--center">
                  <button type="button" className="btn btn--coral btn--lg" onClick={startRun}>
                    <RotateCcw size={17} aria-hidden="true" /> Run again
                  </button>
                </div>
                <p className="game-end__note">Distance is the score; each crane gathered adds five metres.</p>
              </div>
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}

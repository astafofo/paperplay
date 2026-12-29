import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { Play, RotateCcw } from 'lucide-react';
import { useGame } from '../GameContext';
import { useGameSession } from '../useGameSession';
import { clamp, isTypingTarget, mulberry32, type GameProps, type SfxName } from '../types';
import { useGameProgress } from '../../lib/store';
import { formatNumber } from '../../lib/format';
import { GameArtwork } from '../../components/GameArtwork';
import { fillPoly, hash01, readPalette, syncCanvas, withAlpha, type CanvasPalette } from '../canvas';
import {
  FLIGHT_STAR_POINTS,
  circleHitsRect,
  flightDifficulty,
  flightGapHeight,
  flightScore,
  flightSpeed,
  type FlightEntity,
  type FlightEntityKind,
} from './logic';
import './flight.css';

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
  shape: 0 | 1;
}

interface FlightState {
  t: number;
  distW: number;
  speedW: number;
  y: number;
  vy: number;
  targetY: number | null;
  entities: FlightEntity[];
  particles: Particle[];
  nextSpawnAt: number;
  nextId: number;
  rng: () => number;
  stars: number;
  hudTimer: number;
  over: boolean;
  shake: number;
}

interface FlightResult {
  score: number;
  stars: number;
  distW: number;
  newBest: boolean;
}

const U = (W: number, H: number): number => clamp(Math.min(W / 880, H / 560), 0.62, 1.16);
const planeX = (W: number): number => clamp(W * 0.28, 92, 280);

function createState(): FlightState {
  const seed = (Date.now() ^ Math.floor(Math.random() * 0xffffffff)) >>> 0;
  return {
    t: 0,
    distW: 0,
    speedW: flightSpeed(0),
    y: 0,
    vy: 0,
    targetY: null,
    entities: [],
    particles: [],
    nextSpawnAt: 340,
    nextId: 1,
    rng: mulberry32(seed),
    stars: 0,
    hudTimer: 0,
    over: false,
    shake: 0,
  };
}

function addParticle(g: FlightState, p: Particle): void {
  if (g.particles.length > 140) g.particles.shift();
  g.particles.push(p);
}

function burst(g: FlightState, x: number, y: number, u: number, colors: string[], count: number, power: number): void {
  for (let i = 0; i < count; i += 1) {
    const angle = g.rng() * Math.PI * 2;
    const speed = (0.3 + g.rng() * 0.7) * power * u;
    addParticle(g, {
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: 0.4 + g.rng() * 0.45,
      max: 0.85,
      size: (3.5 + g.rng() * 4.5) * u,
      color: colors[Math.floor(g.rng() * colors.length)] ?? colors[0],
      rot: g.rng() * 6,
      vr: (g.rng() - 0.5) * 11,
      shape: g.rng() > 0.5 ? 1 : 0,
    });
  }
}

function spawnWave(g: FlightState, H: number, u: number, W: number): number {
  const rng = g.rng;
  const diff = flightDifficulty(g.distW);
  const x0 = W + 70 * u;
  const marginTop = 46 * u;
  const marginBottom = 46 * u;

  const add = (kind: FlightEntityKind, x: number, w: number, h: number, extra: Partial<FlightEntity> = {}) => {
    g.nextId += 1;
    g.entities.push({ id: g.nextId, kind, x, w, h, phase: rng() * Math.PI * 2, ...extra });
  };

  const addStarLine = (x: number, y: number, count: number, gap: number, wave = 0, vertical = 0) => {
    for (let i = 0; i < count; i += 1) {
      const sy = y + Math.sin(i * 1.15) * wave + (vertical ? (i - (count - 1) / 2) * vertical : 0);
      add('star', x + i * gap, 26 * u, 26 * u, { y: clamp(sy, marginTop + 26 * u, H - marginBottom - 26 * u) });
    }
  };

  const addGate = (x: number, gapCentre?: number) => {
    const gap = flightGapHeight(H, u, diff);
    const cMin = marginTop + gap / 2 + 8 * u;
    const cMax = H - marginBottom - gap / 2 - 8 * u;
    const c = clamp(gapCentre ?? cMin + rng() * (cMax - cMin), cMin, cMax);
    const w = (74 + diff * 22) * u;
    add('cloud', x, w, gap, { gapTop: c - gap / 2, gapBottom: c + gap / 2 });
    return { c, gap };
  };

  const addIsland = (x: number, y: number, w?: number) => {
    const iw = w ?? (120 + rng() * 70) * u;
    const ih = (iw / 3.4) * (0.8 + rng() * 0.3);
    add('island', x, iw, ih, { y: clamp(y, marginTop + ih / 2, H - marginBottom - ih / 2) });
    return { iw, ih };
  };

  const roll = rng();

  // Calm opening: a star line and then a gentle gate.
  if (g.distW < 620) {
    if (roll < 0.5) {
      const y = H * (0.36 + rng() * 0.28);
      addStarLine(x0, y, 5, 42 * u, 26 * u);
    } else {
      const { c, gap } = addGate(x0);
      addStarLine(x0 + 6 * u, c - gap * 0.22, 3, 22 * u, 0, gap * 0.22);
    }
    return (330 + rng() * 110) * u / u;
  }

  if (roll < 0.36) {
    // Cloud gate, stars threading the gap, maybe a second offset gate later.
    const { c, gap } = addGate(x0);
    addStarLine(x0 + 6 * u, c - gap * 0.24, 3, 21 * u, 0, gap * 0.24);
    if (diff > 0.35 && rng() < 0.4) {
      const second = addGate(x0 + 380 * u, c < H * 0.5 ? H * 0.68 : H * 0.32);
      addStarLine(x0 + 380 * u + 6 * u, second.c - second.gap * 0.24, 3, 21 * u, 0, second.gap * 0.24);
      return 760 + rng() * 100;
    }
    return 360 + rng() * 120;
  }

  if (roll < 0.62) {
    // Floating island with a star trail above or below it.
    const y = H * (0.3 + rng() * 0.38);
    const { ih } = addIsland(x0, y, (140 + diff * 46) * u);
    const above = y > H * 0.5 ? -1 : 1;
    addStarLine(x0 + 8 * u, y + above * (ih / 2 + 34 * u), 4, 30 * u, 0, above * 14 * u);
    return 320 + rng() * 110;
  }

  if (roll < 0.82) {
    // Staggered pair: one island high, one low; slip between them.
    const gap = H * (0.36 - 0.06 * diff);
    const topY = H * 0.25 - gap * 0.15;
    const botY = H * 0.75 + gap * 0.15;
    addIsland(x0, topY, (124 + diff * 30) * u);
    addIsland(x0 + 190 * u, botY, (120 + diff * 30) * u);
    addStarLine(x0 + 10 * u, H * 0.5, 4, 58 * u, 16 * u);
    return 360 + rng() * 100;
  }

  // Wavy star ribbon with a gate beyond it.
  {
    const y = H * (0.42 + rng() * 0.18);
    addStarLine(x0, y, 6, 36 * u, 58 * u);
    addGate(x0 + 330 * u, H - y);
    return 340 + rng() * 90;
  }
}

function crash(g: FlightState, x: number, y: number, u: number, pal: CanvasPalette, sfx: (name: SfxName) => void): void {
  if (g.over) return;
  g.over = true;
  g.shake = 1;
  sfx('hit');
  burst(g, x, y, u, [pal.coral, pal.coralDeep, pal.honey, pal.paperSoft, pal.sky], 28, 330);
}

interface FlightGeometry {
  W: number;
  H: number;
  u: number;
  px: number;
}

function stepFlight(
  g: FlightState,
  dt: number,
  geo: FlightGeometry,
  axis: number,
  pal: CanvasPalette,
  sfx: (name: SfxName) => void,
): void {
  const { W, H, u, px } = geo;
  g.t += dt;
  g.speedW = flightSpeed(g.distW);
  g.distW += g.speedW * dt;
  const dx = g.speedW * u * dt;

  // Steering: pointer target takes priority, otherwise keys vs. gravity sink.
  const maxVy = 440 * u;
  if (g.targetY !== null) {
    const want = clamp((g.targetY - g.y) * 9, -maxVy * 1.1, maxVy * 1.1);
    g.vy += (want - g.vy) * Math.min(1, dt * 14);
  } else {
    g.vy += (axis * 1550 + 360) * u * dt;
    g.vy = clamp(g.vy, -maxVy, maxVy + 40 * u);
  }
  g.y += g.vy * dt;

  // Soft walls: the plane banks along the top and bottom margins.
  const topLimit = 26 * u;
  const botLimit = H - 26 * u;
  if (g.y < topLimit) {
    g.y = topLimit;
    if (g.vy < 0) g.vy = 0;
  } else if (g.y > botLimit) {
    g.y = botLimit;
    if (g.vy > 0) g.vy = 0;
  }

  // Spawn upcoming waves.
  let guard = 0;
  while (g.distW >= g.nextSpawnAt && guard < 3) {
    guard += 1;
    const extra = spawnWave(g, H, u, W);
    g.nextSpawnAt = g.distW + extra;
  }

  // Plane trail.
  if (g.rng() < dt * 34) {
    addParticle(g, {
      x: px - 18 * u,
      y: g.y + (g.rng() - 0.5) * 8 * u,
      vx: -g.speedW * 0.5 * u,
      vy: (g.rng() - 0.5) * 16 * u,
      life: 0.45,
      max: 0.45,
      size: (2.5 + g.rng() * 2.5) * u,
      color: g.rng() > 0.5 ? pal.paperSoft : pal.honey,
      rot: g.rng() * 6,
      vr: (g.rng() - 0.5) * 8,
      shape: 0,
    });
  }

  const radius = 10.5 * u;
  for (const e of g.entities) {
    e.x -= dx;
    if (e.kind === 'star') {
      if (e.collected) continue;
      const sx = e.x + e.w / 2;
      const sy = e.y ?? 0;
      const ddx = px - sx;
      const ddy = g.y - sy;
      if (ddx * ddx + ddy * ddy <= (radius + 15 * u) * (radius + 15 * u)) {
        e.collected = true;
        g.stars += 1;
        sfx('star');
        burst(g, sx, sy, u, [pal.honey, pal.honeyDeep, pal.paperSoft], 8, 140);
      }
      continue;
    }
    if (g.over) continue;
    if (e.kind === 'cloud') {
      const top = e.gapTop ?? 0;
      const bottom = e.gapBottom ?? 0;
      if (
        circleHitsRect(px, g.y, radius, e.x + 8 * u, -60, e.w - 16 * u, top + 60) ||
        circleHitsRect(px, g.y, radius, e.x + 8 * u, bottom, e.w - 16 * u, H - bottom + 60)
      ) {
        crash(g, px, g.y, u, pal, sfx);
        break;
      }
    } else if (e.kind === 'island') {
      const cy = e.y ?? 0;
      if (circleHitsRect(px, g.y, radius, e.x + 10 * u, cy - e.h / 2 + 6 * u, e.w - 20 * u, e.h - 12 * u)) {
        crash(g, px, g.y, u, pal, sfx);
        break;
      }
    }
  }
  g.entities = g.entities.filter((e) => e.x + e.w > -130 * u);

  for (const p of g.particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.rot += p.vr * dt;
    p.life -= dt;
  }
  if (g.particles.length > 0) g.particles = g.particles.filter((p) => p.life > 0);
  if (g.shake > 0) g.shake = Math.max(0, g.shake - dt * 2.2);
}

/* ————————————————————————— Drawing ————————————————————————— */

function drawDistantCloud(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, light: string, shade: string, alpha: number): void {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x, y);
  ctx.scale(s / 80, s / 80);
  fillPoly(ctx, [[-96, 18], [-58, -8], [-28, -24], [0, -6], [-12, 20]], light);
  fillPoly(ctx, [[-10, 10], [20, -24], [56, -20], [86, 8], [46, 26], [2, 26]], light);
  fillPoly(ctx, [[20, -24], [56, -20], [62, 8], [34, 6], [12, 12]], shade);
  fillPoly(ctx, [[-56, 18], [-20, 6], [28, 14], [58, 26], [6, 34], [-42, 30]], shade);
  ctx.restore();
}

function drawCloudMass(
  ctx: CanvasRenderingContext2D,
  x: number,
  w: number,
  edgeY: number,
  down: boolean,
  pal: CanvasPalette,
  seed: number,
  phase: number,
  t: number,
): void {
  // A stacked bank of paper puff clouds. `edgeY` is the corridor-facing edge.
  const dir = down ? 1 : -1; // down = mass hangs from the top (puffs below body)
  const count = 4;
  const r = w / 3.2;
  const bodyFar = down ? -80 : edgeY + 2 * r + 90;
  const bodyNear = down ? edgeY - r * 0.55 : edgeY + r * 0.55;
  // body
  ctx.fillStyle = pal.paperSoft;
  ctx.fillRect(x - r * 0.4, down ? bodyFar : bodyNear, w + r * 0.8, Math.abs(bodyNear - bodyFar));
  // puffs along edge
  for (let i = 0; i < count; i += 1) {
    const fx = x + (w * (i + 0.5)) / count;
    const wob = Math.sin(t * 1.3 + phase + i * 1.7) * 2.2;
    const rr = r * (0.78 + hash01(seed, i) * 0.32);
    const cy = edgeY + dir * (rr * 0.34) + wob;
    ctx.fillStyle = pal.white;
    ctx.beginPath();
    ctx.arc(fx, cy, rr, 0, Math.PI * 2);
    ctx.fill();
    // shade crescent on the side facing the corridor
    ctx.fillStyle = withAlpha(pal.sky, 0.34);
    ctx.beginPath();
    ctx.arc(fx + rr * 0.16, cy + dir * rr * 0.2, rr * 0.82, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = pal.white;
    ctx.beginPath();
    ctx.arc(fx - rr * 0.06, cy - dir * rr * 0.08, rr * 0.78, 0, Math.PI * 2);
    ctx.fill();
  }
  // crisp ink edge along the corridor-facing side
  ctx.strokeStyle = withAlpha(pal.ink, 0.75);
  ctx.lineWidth = 2;
  ctx.beginPath();
  const edge = edgeY + dir * (r * 1.02);
  ctx.moveTo(x - r * 0.4, edge);
  ctx.lineTo(x + w + r * 0.4, edge);
  ctx.stroke();
  ctx.strokeStyle = withAlpha(pal.skyDeep, 0.45);
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  for (let i = 0; i < 3; i += 1) {
    const cx = x + w * (0.25 + i * 0.25);
    ctx.moveTo(cx, edge - dir * 12);
    ctx.lineTo(cx + w * 0.07, edge - dir * 3);
  }
  ctx.stroke();
}

function drawIsland(ctx: CanvasRenderingContext2D, e: FlightEntity, u: number, pal: CanvasPalette): void {
  const { x, w, h } = e;
  const cy = e.y ?? 0;
  const top = cy - h / 2;
  const lw = Math.max(1.6, 2 * u);
  // underside rock
  fillPoly(ctx, [[x, cy - h * 0.04], [x + w * 0.24, top + h * 0.34], [x + w * 0.5, cy + h * 0.5], [x + w * 0.76, top + h * 0.3], [x + w, cy - h * 0.04]], pal.skyDeep);
  fillPoly(ctx, [[x + w * 0.24, top + h * 0.34], [x + w * 0.5, top + h * 0.16], [x + w * 0.5, cy + h * 0.5]], pal.sky);
  fillPoly(ctx, [[x + w * 0.5, top + h * 0.16], [x + w * 0.76, top + h * 0.3], [x + w * 0.5, cy + h * 0.5]], withAlpha(pal.skyDeep, 0.72));
  fillPoly(ctx, [[x + w * 0.7, top + h * 0.22], [x + w, cy - h * 0.04], [x + w * 0.8, top + h * 0.46]], withAlpha(pal.ink, 0.2));
  // grass cap
  fillPoly(ctx, [[x - 4 * u, cy - h * 0.04], [x + w * 0.15, top], [x + w * 0.5, top - h * 0.06], [x + w * 0.85, top], [x + w + 4 * u, cy - h * 0.04], [x + w * 0.7, cy + h * 0.1], [x + w * 0.3, cy + h * 0.1]], pal.sage);
  fillPoly(ctx, [[x + w * 0.15, top], [x + w * 0.5, top - h * 0.06], [x + w * 0.46, cy + h * 0.08], [x + w * 0.3, cy + h * 0.1]], withAlpha(pal.sageDeep, 0.36));
  // grass tufts
  const tufts = 3;
  for (let i = 0; i < tufts; i += 1) {
    const tx = x + w * (0.22 + i * 0.27);
    const ty = top - h * 0.04;
    fillPoly(ctx, [[tx - 3 * u, ty + 2], [tx, ty - 9 * u], [tx + 3 * u, ty + 2]], pal.sageDeep);
  }
  // outlines
  ctx.strokeStyle = pal.ink;
  ctx.lineWidth = lw;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(x, cy - h * 0.04);
  ctx.lineTo(x + w * 0.24, top + h * 0.34);
  ctx.lineTo(x + w * 0.5, cy + h * 0.5);
  ctx.lineTo(x + w * 0.76, top + h * 0.3);
  ctx.lineTo(x + w, cy - h * 0.04);
  ctx.stroke();
  ctx.strokeStyle = withAlpha(pal.ink, 0.45);
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(x + w * 0.24, top + h * 0.34);
  ctx.lineTo(x + w * 0.5, top + h * 0.16);
  ctx.lineTo(x + w * 0.76, top + h * 0.3);
  ctx.stroke();
}

function drawStar(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, rot: number, pal: CanvasPalette, u: number): void {
  ctx.save();
  ctx.translate(cx, cy);
  // halo
  ctx.fillStyle = withAlpha(pal.honey, 0.24);
  ctx.beginPath();
  ctx.arc(0, 0, r * 1.9, 0, Math.PI * 2);
  ctx.fill();
  ctx.rotate(rot);
  const pts: Array<[number, number]> = [];
  for (let i = 0; i < 10; i += 1) {
    const rr = i % 2 === 0 ? r : r * 0.46;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    pts.push([Math.cos(a) * rr, Math.sin(a) * rr]);
  }
  fillPoly(ctx, pts, pal.honey, pal.ink, Math.max(1.3, 1.6 * u));
  fillPoly(ctx, [[0, 0], pts[2], pts[0], pts[8]], withAlpha(pal.white, 0.34));
  ctx.restore();
}

function drawPlane(ctx: CanvasRenderingContext2D, x: number, y: number, u: number, vy: number, pal: CanvasPalette): void {
  const tilt = clamp(Math.atan2(vy, 640 * u), -0.46, 0.5);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);
  ctx.scale(0.64 * u, 0.64 * u);
  const lw = 2.4;
  // lower wing (shadowed fold)
  fillPoly(ctx, [[-44, 2], [10, 18], [30, 44], [-8, 22]], pal.skyDeep, pal.ink, lw);
  // upper wing
  fillPoly(ctx, [[-44, 2], [10, 18], [30, -34], [6, -8]], pal.white, pal.ink, lw);
  fillPoly(ctx, [[-44, 2], [10, 18], [2, 2]], pal.sky, pal.ink, lw);
  // keel
  fillPoly(ctx, [[-44, 2], [2, 2], [10, 18]], pal.coral, pal.ink, lw);
  // nose accent
  fillPoly(ctx, [[20, -22], [30, -34], [14, 12]], withAlpha(pal.coral, 0.9));
  ctx.strokeStyle = withAlpha(pal.ink, 0.4);
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(-10, 0);
  ctx.lineTo(10, 18);
  ctx.stroke();
  ctx.restore();
}

function drawFlight(ctx: CanvasRenderingContext2D, g: FlightState, W: number, H: number, pal: CanvasPalette): void {
  const u = U(W, H);
  const px = planeX(W);
  const scroll = g.distW * u;

  ctx.clearRect(0, 0, W, H);
  ctx.save();
  if (g.shake > 0) {
    ctx.translate(Math.sin(g.t * 71) * g.shake * 7 * u, Math.cos(g.t * 59) * g.shake * 4 * u);
  }

  // Sky wash
  ctx.fillStyle = pal.paper;
  ctx.fillRect(-20, -20, W + 40, H + 40);
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, withAlpha(pal.sky, 0.92));
  sky.addColorStop(0.5, withAlpha(pal.sky, 0.44));
  sky.addColorStop(0.86, withAlpha(pal.honey, 0.42));
  sky.addColorStop(1, withAlpha(pal.sage, 0.5));
  ctx.fillStyle = sky;
  ctx.fillRect(-20, -20, W + 40, H + 40);

  // Sun
  const sunX = W * 0.8;
  const sunY = H * 0.2;
  ctx.fillStyle = withAlpha(pal.honey, 0.95);
  ctx.beginPath();
  ctx.arc(sunX, sunY, 44 * u, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = withAlpha(pal.honeyDeep, 0.55);
  ctx.lineWidth = 1.5;
  ctx.setLineDash([5, 9]);
  ctx.beginPath();
  ctx.arc(sunX, sunY, 60 * u, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // Far paper ridge silhouettes (slow parallax)
  const ridgeOff = (scroll * 0.08) % (220 * u);
  ctx.fillStyle = withAlpha(pal.skyDeep, 0.18);
  ctx.beginPath();
  ctx.moveTo(-40, H * 0.82);
  for (let i = -1; i < Math.ceil(W / (110 * u)) + 2; i += 1) {
    const bx = i * 110 * u - ridgeOff;
    const peak = H * (0.66 + hash01(5, i) * 0.08);
    ctx.lineTo(bx, H * 0.82);
    ctx.lineTo(bx + 55 * u, peak);
  }
  ctx.lineTo(W + 60, H + 20);
  ctx.lineTo(-40, H + 20);
  ctx.closePath();
  ctx.fill();

  // High clouds (parallax)
  for (let i = 0; i < 5; i += 1) {
    const span = W + 360 * u;
    const cx = (((i * 271 * u + 90 * u - scroll * (0.12 + (i % 3) * 0.03)) % span) + span) % span - 160 * u;
    const cy = H * (0.12 + ((i * 37) % 30) / 100) + 20;
    drawDistantCloud(ctx, cx, cy, (54 + (i % 3) * 22) * u, withAlpha(pal.white, 0.82), withAlpha(pal.sky, 0.26), 0.75);
  }

  // Entities behind clouds first: stars + islands
  for (const e of g.entities) {
    if (e.kind === 'star' && !e.collected) {
      const bob = Math.sin(g.t * 3 + e.phase) * 3.5 * u;
      drawStar(ctx, e.x + e.w / 2, (e.y ?? 0) + bob, 12.5 * u, Math.sin(g.t * 1.4 + e.phase) * 0.35 + g.t * 0.6, pal, u);
    } else if (e.kind === 'island') {
      const bob = Math.sin(g.t * 1.1 + e.phase) * 3 * u;
      ctx.save();
      ctx.translate(0, bob);
      drawIsland(ctx, e, u, pal);
      ctx.restore();
    }
  }

  // Cloud gates
  for (const e of g.entities) {
    if (e.kind !== 'cloud') continue;
    drawCloudMass(ctx, e.x, e.w, e.gapTop ?? 0, true, pal, e.id * 13 + 3, e.phase, g.t);
    drawCloudMass(ctx, e.x, e.w, e.gapBottom ?? H, false, pal, e.id * 17 + 5, e.phase + 1.4, g.t);
  }

  // Particles
  for (const p of g.particles) {
    const a = clamp(p.life / p.max, 0, 1);
    ctx.save();
    ctx.globalAlpha = a;
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rot);
    if (p.shape === 0) {
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size);
    } else {
      fillPoly(ctx, [[0, -p.size * 0.62], [p.size * 0.56, p.size * 0.46], [-p.size * 0.56, p.size * 0.46]], p.color);
    }
    ctx.restore();
  }

  // The folded plane
  if (!g.over) drawPlane(ctx, px, g.y, u, g.vy, pal);

  // Soft vignette-free bottom grass band
  ctx.fillStyle = withAlpha(pal.sageDeep, 0.22);
  ctx.fillRect(-20, H - 14 * u, W + 40, 20 * u);

  ctx.restore();
}

/* ————————————————————————— Component ————————————————————————— */

export default function FlightGame({ autoStart = false }: GameProps) {
  const { phase, paused, sfx, recordScore, setPhase } = useGame();
  const progress = useGameProgress('flight');
  useGameSession(phase, paused);

  const [hud, setHud] = useState({ score: 0, stars: 0 });
  const [result, setResult] = useState<FlightResult | null>(null);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stateRef = useRef<FlightState | null>(null);
  const palRef = useRef<CanvasPalette>(readPalette());
  const geoRef = useRef<FlightGeometry>({ W: 800, H: 500, u: 1, px: 200 });
  const keysRef = useRef({ up: false, down: false });
  const pointerIdRef = useRef<number | null>(null);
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
    keysRef.current = { up: false, down: false };
    pointerIdRef.current = null;
    setHud({ score: 0, stars: 0 });
    setResult(null);
    setPhase('playing');
    sfx('page');
  }, [setPhase, sfx]);

  useEffect(() => {
    if (!autoStart || autoStartedRef.current) return;
    autoStartedRef.current = true;
    stateRef.current = createState();
    palRef.current = readPalette();
    if (phase === 'title') setPhase('playing');
  }, [autoStart, phase, setPhase]);

  // Keyboard steering.
  useEffect(() => {
    if (phase !== 'playing' || paused) return;
    const down = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return;
      if (isTypingTarget(event.target)) return;
      if (event.code === 'ArrowUp' || event.code === 'KeyW') {
        event.preventDefault();
        keysRef.current.up = true;
        if (stateRef.current) stateRef.current.targetY = null;
      } else if (event.code === 'ArrowDown' || event.code === 'KeyS') {
        event.preventDefault();
        keysRef.current.down = true;
        if (stateRef.current) stateRef.current.targetY = null;
      }
    };
    const up = (event: KeyboardEvent) => {
      if (event.code === 'ArrowUp' || event.code === 'KeyW') keysRef.current.up = false;
      else if (event.code === 'ArrowDown' || event.code === 'KeyS') keysRef.current.down = false;
    };
    const blur = () => {
      keysRef.current = { up: false, down: false };
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', blur);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', blur);
      keysRef.current = { up: false, down: false };
    };
  }, [paused, phase]);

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

    const report = (g: FlightState) => {
      if (reported) return;
      reported = true;
      const score = flightScore(g.distW, g.stars);
      const metres = Math.floor(g.distW / 16);
      const prev = progressRef.current;
      const prevExtra = prev?.extra ?? {};
      const prevBestStars = typeof prevExtra.bestStars === 'number' ? prevExtra.bestStars : 0;
      const prevBestDistance = typeof prevExtra.bestDistance === 'number' ? prevExtra.bestDistance : 0;
      const newBest = score > (prev?.bestScore ?? 0);
      recordScore(score, {
        label: `${formatNumber(score)} pts · ${g.stars} ${g.stars === 1 ? 'star' : 'stars'}`,
        extra: {
          bestStars: Math.max(prevBestStars, g.stars),
          bestDistance: Math.max(prevBestDistance, metres),
        },
        extraDelta: { flights: 1, totalStars: g.stars },
      });
      setHud({ score, stars: g.stars });
      setResult({ score, stars: g.stars, distW: g.distW, newBest });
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
      const geo: FlightGeometry = { W, H, u, px: planeX(W) };
      geoRef.current = geo;
      if (g.y === 0) g.y = H * 0.46;
      const axis = (keysRef.current.down ? 1 : 0) - (keysRef.current.up ? 1 : 0);
      stepFlight(g, dt, geo, axis, palRef.current, (name) => sfxRef.current(name));
      drawFlight(ctx, g, W, H, palRef.current);

      g.hudTimer += dt;
      if (g.hudTimer >= 0.08) {
        g.hudTimer = 0;
        const score = flightScore(g.distW, g.stars);
        setHud((prevHud) => (prevHud.score === score && prevHud.stars === g.stars ? prevHud : { score, stars: g.stars }));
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

  const pointerY = (event: ReactPointerEvent<HTMLCanvasElement>): number => {
    const rect = event.currentTarget.getBoundingClientRect();
    return event.clientY - rect.top;
  };

  const onPointerDown = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    if (phase !== 'playing' || paused || !stateRef.current) return;
    event.preventDefault();
    pointerIdRef.current = event.pointerId;
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // Pointer capture is best-effort (synthetic events may not support it).
    }
    stateRef.current.targetY = pointerY(event);
  };

  const onPointerMove = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    if (pointerIdRef.current !== event.pointerId || !stateRef.current) return;
    stateRef.current.targetY = pointerY(event);
  };

  const releasePointer = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    if (pointerIdRef.current !== event.pointerId) return;
    pointerIdRef.current = null;
    if (stateRef.current) stateRef.current.targetY = null;
  };

  const bestScore = progress?.bestScore ?? 0;
  const bestStars = typeof progress?.extra.bestStars === 'number' ? progress.extra.bestStars : 0;

  const titleScreen = (
    <div className="game-screen">
      <div className="game-poster title-split flight-title">
        <div className="title-split__art art-leaf flight-title__leaf">
          <div className="art-leaf__scene">
            <GameArtwork id="flight" />
          </div>
          <div className="art-leaf__body">
            <p className="art-leaf__caption">A single sheet, thrown far. Mind the gaps.</p>
            <div className="art-leaf__chips">
              <span>Steer</span>
              <span>Gather stars</span>
              <span>Stay aloft</span>
            </div>
          </div>
        </div>

        <div className="title-split__copy">
          <span className="eyebrow">Plate 04 · Arcade · 1 player</span>
          <h2 className="game-poster__title">
            Paper <em>Flight</em>
          </h2>
          <p className="game-poster__tagline">Cast off. Catch the wind.</p>
          <p className="game-poster__lead">
            Steer a folded dart through cut-paper cloud banks and drifting islands. Gather honey stars,
            thread the narrowing gaps, and keep your nose up as the sky quickens.
          </p>

          <ol className="game-poster__steps">
            <li>
              <span>01</span> Hold ↑ / W to lift the nose and ↓ / S to dip. Let go and the dart sinks.
            </li>
            <li>
              <span>02</span> On touch, drag anywhere on the sky — the plane follows your finger.
            </li>
            <li>
              <span>03</span> Distance and stars both score. Every cloud bank or island clips a wing and ends the flight.
            </li>
          </ol>

          <div className="game-actions">
            <button type="button" className="btn btn--coral btn--lg" onClick={startRun}>
              <Play size={18} fill="currentColor" aria-hidden="true" /> Launch the dart
            </button>
            <span className="game-note" style={{ marginTop: 0 }}>
              Keyboard: ↑ ↓ or W S · Touch: drag to steer
            </span>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flight-game" data-accent="sky">
      {phase === 'title' ? (
        titleScreen
      ) : (
        <>
          <canvas
            ref={canvasRef}
            className="flight-canvas"
            aria-label="Paper Flight play field: steer a folded paper plane through cloud gaps and past islands"
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={releasePointer}
            onPointerCancel={releasePointer}
          />

          <div className="flight-hud" aria-hidden="true">
            <div className="flight-hud__group">
              <span className="flight-stat">
                <span>Score</span>
                <strong>{formatNumber(hud.score)}</strong>
              </span>
              <span className="flight-stat">
                <span>Stars</span>
                <strong>{hud.stars}</strong>
              </span>
            </div>
            {bestScore > 0 ? (
              <span className="flight-best">
                Best {formatNumber(bestScore)} pts{bestStars > 0 ? ` · ${bestStars} stars` : ''}
              </span>
            ) : null}
          </div>

          <p className="sr-only" aria-live="polite">
            {hud.score} points, {hud.stars} stars gathered.
          </p>

          {phase === 'ended' && result ? (
            <div className="game-end" role="dialog" aria-modal="true" aria-labelledby="flight-end-title">
              <div className="game-end__sheet">
                <span className="stamp game-end__stamp">{result.newBest ? 'Best' : 'Folded'}</span>
                <span className="eyebrow">The flight comes down</span>
                <h2 id="flight-end-title">{result.newBest ? 'A higher sky.' : 'A clipped wing.'}</h2>
                <p className="game-end__lead">
                  {result.newBest
                    ? 'Further and richer than any flight before it on this device. There is more sky above that mark.'
                    : 'A cloud bank or an island caught the dart. Thread the gaps cleanly and let the stars guide your line.'}
                </p>
                <div className="game-end__stats">
                  <div className="game-end__stat">
                    <span>Score</span>
                    <strong>{formatNumber(result.score)}</strong>
                  </div>
                  <div className="game-end__stat">
                    <span>Stars</span>
                    <strong>{result.stars}</strong>
                  </div>
                  <div className="game-end__stat">
                    <span>Distance</span>
                    <strong>{formatNumber(Math.floor(result.distW / 16))} m</strong>
                  </div>
                </div>
                <div className="game-actions game-actions--center">
                  <button type="button" className="btn btn--coral btn--lg" onClick={startRun}>
                    <RotateCcw size={17} aria-hidden="true" /> Throw again
                  </button>
                </div>
                <p className="game-end__note">Each star adds {FLIGHT_STAR_POINTS} points on top of the distance flown.</p>
              </div>
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}

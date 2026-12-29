/** Paper Golf — canvas renderer and per-round state helpers. */
import { clamp, roundRect } from '../types';
import { fillPoly, hash01, withAlpha, type CanvasPalette } from '../canvas';
import {
  BALL_R,
  CUP_R,
  GOLF_H,
  GOLF_HOLES,
  GOLF_W,
  makeBall,
  type GolfBallState,
} from './logic';

export type LocalPhase = 'aim' | 'rolling' | 'water' | 'sunk' | 'banner';

export interface GolfBanner {
  holeIndex: number;
  strokes: number;
  points: number;
  label: string;
  toPar: number;
  picked: boolean;
  ace: boolean;
}

export interface GolfFx {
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
  shape: 'square' | 'tri' | 'ring' | 'dot';
  gravity: number;
  drag: number;
  grow: number;
}

export interface GolfRun {
  holeIndex: number;
  ball: GolfBallState;
  strokes: number;
  results: Array<number | undefined>;
  pickedUp: boolean[];
  phase: LocalPhase;
  timer: number;
  sinkT: number;
  acc: number;
  time: number;
  aimAngle: number;
  power: number;
  charging: boolean;
  chargeClock: number;
  drag: { pointerId: number } | null;
  fx: GolfFx[];
  banner: GolfBanner | null;
  skipBanner: boolean;
  wallCooldown: number;
}

export interface FieldView {
  scale: number;
  ox: number;
  oy: number;
}

const TAU = Math.PI * 2;
export const CHARGE_HALF_CYCLE = 1.3;
export const BANNER_SECONDS = 2.1;

/** Fit of the 1000×640 course sheet inside the canvas, leaving room for the HUD and controls. */
export function fieldView(W: number, H: number): FieldView {
  const stacked = W < 640 && H >= 540;
  const short = H < 540;
  const top = stacked ? 112 : short ? 56 : 78;
  const bottom = stacked ? 104 : short ? 62 : 92;
  const side = stacked ? 8 : 16;
  const availW = Math.max(80, W - side * 2);
  const availH = Math.max(80, H - top - bottom);
  const scale = Math.min(availW / GOLF_W, availH / GOLF_H);
  const fw = GOLF_W * scale;
  const fh = GOLF_H * scale;
  return {
    scale,
    ox: (W - fw) / 2,
    oy: top + (availH - fh) / 2,
  };
}

export function powerFromClock(clock: number): number {
  const cycle = (clock / CHARGE_HALF_CYCLE) % 2;
  return cycle <= 1 ? cycle : 2 - cycle;
}

export function createRun(): GolfRun {
  const run: GolfRun = {
    holeIndex: 0,
    ball: makeBall(GOLF_HOLES[0]),
    strokes: 0,
    results: [],
    pickedUp: [],
    phase: 'aim',
    timer: 0,
    sinkT: 0,
    acc: 0,
    time: 0,
    aimAngle: 0,
    power: 0,
    charging: false,
    chargeClock: 0,
    drag: null,
    fx: [],
    banner: null,
    skipBanner: false,
    wallCooldown: 0,
  };
  loadHole(run, 0);
  return run;
}

export function loadHole(run: GolfRun, index: number): void {
  const hole = GOLF_HOLES[index];
  run.holeIndex = index;
  run.ball = makeBall(hole);
  run.strokes = 0;
  run.phase = 'aim';
  run.timer = 0;
  run.sinkT = 0;
  run.acc = 0;
  run.aimAngle = Math.atan2(hole.cup.y - hole.tee.y, hole.cup.x - hole.tee.x);
  run.power = 0;
  run.charging = false;
  run.chargeClock = 0;
  run.drag = null;
  run.fx = [];
  run.banner = null;
  run.skipBanner = false;
  run.wallCooldown = 0;
}

/* ————————————————————————— Particles ————————————————————————— */

export function spawnRing(
  run: GolfRun,
  x: number,
  y: number,
  color: string,
  size: number,
  grow: number,
  max = 0.55,
): void {
  run.fx.push({
    x,
    y,
    vx: 0,
    vy: 0,
    life: 0,
    max,
    size,
    color,
    rot: 0,
    vr: 0,
    shape: 'ring',
    gravity: 0,
    drag: 0,
    grow,
  });
}

export function spawnSplash(run: GolfRun, x: number, y: number, pal: CanvasPalette): void {
  spawnRing(run, x, y, pal.skyDeep, 6, 120, 0.62);
  spawnRing(run, x, y, pal.white, 2, 76, 0.48);
  const colors = [pal.sky, pal.skyDeep, pal.white, pal.sky];
  for (let i = 0; i < 16; i += 1) {
    const angle = -Math.PI / 2 + (Math.random() - 0.5) * 2.5;
    const speed = 70 + Math.random() * 170;
    run.fx.push({
      x: x + (Math.random() - 0.5) * 14,
      y: y + (Math.random() - 0.5) * 8,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: 0,
      max: 0.42 + Math.random() * 0.3,
      size: 5 + Math.random() * 6,
      color: colors[i % colors.length],
      rot: Math.random() * TAU,
      vr: (Math.random() - 0.5) * 10,
      shape: i % 3 === 0 ? 'dot' : 'square',
      gravity: 520,
      drag: 1.1,
      grow: 0,
    });
  }
}

export function spawnConfetti(run: GolfRun, x: number, y: number, pal: CanvasPalette): void {
  spawnRing(run, x, y, pal.coral, 12, 130, 0.6);
  spawnRing(run, x, y, pal.honey, 4, 86, 0.5);
  const colors = [pal.coral, pal.honey, pal.sage, pal.sky, pal.white, pal.coralDeep];
  for (let i = 0; i < 30; i += 1) {
    const angle = -Math.PI / 2 + (Math.random() - 0.5) * 3.3;
    const speed = 90 + Math.random() * 250;
    run.fx.push({
      x: x + (Math.random() - 0.5) * 20,
      y: y + (Math.random() - 0.5) * 10,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: 0,
      max: 0.65 + Math.random() * 0.55,
      size: 6 + Math.random() * 7,
      color: colors[i % colors.length],
      rot: Math.random() * TAU,
      vr: (Math.random() - 0.5) * 12,
      shape: i % 3 === 0 ? 'tri' : i % 3 === 1 ? 'square' : 'dot',
      gravity: 470,
      drag: 1.5,
      grow: 0,
    });
  }
}

export function updateFx(run: GolfRun, dt: number): void {
  if (run.fx.length === 0) return;
  for (const f of run.fx) {
    f.life += dt;
    if (f.shape !== 'ring') {
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      f.vy += f.gravity * dt;
      const damp = Math.max(0, 1 - f.drag * dt);
      f.vx *= damp;
      f.vy *= damp;
      f.rot += f.vr * dt;
    }
  }
  run.fx = run.fx.filter((f) => f.life < f.max);
}

/* ————————————————————————— Artwork ————————————————————————— */

function drawWater(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  pal: CanvasPalette,
  time: number,
  seed: number,
  reduced: boolean,
): void {
  ctx.save();
  ctx.fillStyle = withAlpha(pal.ink, 0.12);
  roundRect(ctx, x + 4, y + 5, w, h, 18);
  ctx.fill();
  ctx.fillStyle = pal.sky;
  roundRect(ctx, x, y, w, h, 18);
  ctx.fill();
  ctx.fillStyle = withAlpha(pal.white, 0.16);
  roundRect(ctx, x, y, w, h, 18);
  ctx.fill();
  ctx.save();
  ctx.beginPath();
  roundRect(ctx, x, y, w, h, 18);
  ctx.clip();
  ctx.strokeStyle = withAlpha(pal.white, 0.58);
  ctx.lineWidth = 2.4;
  ctx.lineCap = 'round';
  const rows = Math.ceil(h / 32) + 1;
  for (let row = 0; row < rows; row += 1) {
    const yy = y + 10 + row * 32;
    ctx.beginPath();
    for (let xx = x - 12; xx <= x + w + 12; xx += 9) {
      const phase = reduced ? 0 : time * 1.7 + row * 0.85 + seed * 1.4;
      const off = Math.sin(xx * 0.05 + phase) * 3.2;
      if (xx === x - 12) ctx.moveTo(xx, yy + off);
      else ctx.lineTo(xx, yy + off);
    }
    ctx.stroke();
  }
  // A pair of folded paper-lily pads for a little life.
  const padCount = w > 170 ? 2 : 1;
  for (let p = 0; p < padCount; p += 1) {
    const px = x + w * (0.26 + p * 0.44) + hash01(seed + 7, p) * 18;
    const py = y + h * (0.36 + p * 0.3);
    const r = 11 + hash01(seed + 11, p) * 5;
    ctx.fillStyle = withAlpha(pal.sageDeep, 0.72);
    ctx.beginPath();
    ctx.arc(px, py, r, 0.3, TAU - 0.2);
    ctx.lineTo(px, py);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = pal.ink;
    ctx.lineWidth = 1.6;
    ctx.stroke();
  }
  ctx.restore();
  ctx.strokeStyle = pal.skyDeep;
  ctx.lineWidth = 2.6;
  roundRect(ctx, x, y, w, h, 18);
  ctx.stroke();
  ctx.restore();
}

function drawSand(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  pal: CanvasPalette,
  seed: number,
): void {
  ctx.save();
  ctx.fillStyle = withAlpha(pal.ink, 0.1);
  roundRect(ctx, x + 4, y + 5, w, h, 16);
  ctx.fill();
  ctx.fillStyle = pal.honey;
  roundRect(ctx, x, y, w, h, 16);
  ctx.fill();
  ctx.fillStyle = withAlpha(pal.honeyDeep, 0.2);
  roundRect(ctx, x, y, w, h, 16);
  ctx.fill();
  ctx.strokeStyle = pal.honeyDeep;
  ctx.lineWidth = 2.2;
  ctx.setLineDash([8, 6]);
  roundRect(ctx, x + 4, y + 4, w - 8, h - 8, 12);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.save();
  ctx.beginPath();
  roundRect(ctx, x, y, w, h, 16);
  ctx.clip();
  ctx.fillStyle = withAlpha(pal.ink, 0.28);
  const count = Math.min(70, Math.floor((w * h) / 700));
  for (let i = 0; i < count; i += 1) {
    const gx = x + 8 + hash01(seed * 13 + 3, i * 2) * (w - 16);
    const gy = y + 8 + hash01(seed * 13 + 3, i * 2 + 1) * (h - 16);
    ctx.beginPath();
    ctx.arc(gx, gy, 1.1 + hash01(seed + i, 5) * 1.5, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
  ctx.restore();
}

function drawWall(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  pal: CanvasPalette,
): void {
  ctx.save();
  ctx.fillStyle = withAlpha(pal.ink, 0.22);
  roundRect(ctx, x + 4, y + 6, w, h, 5);
  ctx.fill();
  ctx.fillStyle = pal.coral;
  roundRect(ctx, x, y, w, h, 5);
  ctx.fill();
  ctx.save();
  ctx.beginPath();
  roundRect(ctx, x, y, w, h, 5);
  ctx.clip();
  ctx.fillStyle = withAlpha(pal.coralDeep, 0.36);
  if (w >= h) ctx.fillRect(x, y + h * 0.62, w, h * 0.38);
  else ctx.fillRect(x + w * 0.62, y, w * 0.38, h);
  ctx.fillStyle = withAlpha(pal.white, 0.34);
  if (w >= h) ctx.fillRect(x, y, w, h * 0.2);
  else ctx.fillRect(x, y, w * 0.2, h);
  ctx.restore();
  // Centre crease
  ctx.strokeStyle = withAlpha(pal.ink, 0.4);
  ctx.lineWidth = 1.6;
  ctx.setLineDash([7, 6]);
  ctx.beginPath();
  if (w >= h) {
    ctx.moveTo(x + 10, y + h / 2);
    ctx.lineTo(x + w - 10, y + h / 2);
  } else {
    ctx.moveTo(x + w / 2, y + 10);
    ctx.lineTo(x + w / 2, y + h - 10);
  }
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.strokeStyle = pal.ink;
  ctx.lineWidth = 2.6;
  ctx.lineJoin = 'round';
  roundRect(ctx, x, y, w, h, 5);
  ctx.stroke();
  ctx.restore();
}

function drawCup(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  index: number,
  pal: CanvasPalette,
  time: number,
  reduced: boolean,
): void {
  ctx.save();
  // Pole behind the flag.
  ctx.strokeStyle = pal.ink;
  ctx.lineWidth = 3.4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx, cy - 5);
  ctx.lineTo(cx, cy - 64);
  ctx.stroke();
  const wave = reduced ? 0 : Math.sin(time * 3.4 + index) * 4.5;
  fillPoly(
    ctx,
    [
      [cx + 1, cy - 64],
      [cx + 43, cy - 55 + wave],
      [cx + 1, cy - 37],
    ],
    pal.coral,
    pal.ink,
    2.4,
  );
  ctx.strokeStyle = withAlpha(pal.white, 0.5);
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(cx + 6, cy - 58);
  ctx.lineTo(cx + 26, cy - 53 + wave * 0.6);
  ctx.stroke();
  // Flag number.
  ctx.fillStyle = pal.ink;
  ctx.font = '700 17px "DM Sans Variable", "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(index + 1), cx + 15, cy - 50 + wave * 0.35);
  // Pole cap.
  ctx.fillStyle = pal.honey;
  ctx.beginPath();
  ctx.arc(cx, cy - 67, 4.8, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = pal.ink;
  ctx.lineWidth = 2;
  ctx.stroke();
  // Rim and hole.
  ctx.fillStyle = withAlpha(pal.ink, 0.18);
  ctx.beginPath();
  ctx.ellipse(cx + 3, cy + 5, CUP_R + 2, CUP_R - 3, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = pal.white;
  ctx.beginPath();
  ctx.ellipse(cx, cy, CUP_R, CUP_R - 3, 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = pal.ink;
  ctx.lineWidth = 2.4;
  ctx.stroke();
  ctx.fillStyle = pal.ink;
  ctx.beginPath();
  ctx.ellipse(cx, cy, CUP_R - 5.5, CUP_R - 7.5, 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = withAlpha(pal.white, 0.32);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx - 3, cy - 3, (CUP_R - 6) * 0.55, Math.PI * 0.9, Math.PI * 1.65);
  ctx.stroke();
  ctx.restore();
}

function drawAimGuide(
  ctx: CanvasRenderingContext2D,
  run: GolfRun,
  pal: CanvasPalette,
): void {
  const { ball, power, aimAngle } = run;
  if (power <= 0.015) return;
  const dx = Math.cos(aimAngle);
  const dy = Math.sin(aimAngle);
  const px = -dy;
  const py = dx;
  const startX = ball.x + dx * 34;
  const startY = ball.y + dy * 34;
  const len = 30 + power * 165;
  const endX = startX + dx * len;
  const endY = startY + dy * len;
  const hot = power > 0.82;
  const accent = hot ? pal.coral : pal.honey;

  ctx.save();
  ctx.lineCap = 'round';
  ctx.strokeStyle = withAlpha(pal.ink, 0.28);
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.moveTo(startX, startY);
  ctx.lineTo(endX, endY);
  ctx.stroke();
  ctx.strokeStyle = accent;
  ctx.lineWidth = 4.5;
  ctx.setLineDash([0.1, 13]);
  ctx.beginPath();
  ctx.moveTo(startX, startY);
  ctx.lineTo(endX, endY);
  ctx.stroke();
  ctx.setLineDash([]);
  // Arrow head
  fillPoly(
    ctx,
    [
      [endX + dx * 19, endY + dy * 19],
      [endX + px * 10 - dx * 4, endY + py * 10 - dy * 4],
      [endX - px * 10 - dx * 4, endY - py * 10 - dy * 4],
    ],
    accent,
    pal.ink,
    2.2,
  );
  // Power dial around the ball
  const ringR = 25;
  ctx.strokeStyle = withAlpha(pal.ink, 0.2);
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.arc(ball.x, ball.y, ringR, 0, TAU);
  ctx.stroke();
  ctx.strokeStyle = hot ? pal.coral : pal.honeyDeep;
  ctx.lineWidth = 4.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(ball.x, ball.y, ringR, -Math.PI / 2, -Math.PI / 2 + power * TAU);
  ctx.stroke();
  ctx.restore();
}

function drawBall(
  ctx: CanvasRenderingContext2D,
  run: GolfRun,
  pal: CanvasPalette,
  scale: number,
): void {
  if (run.phase === 'water' || run.phase === 'banner') return;
  const { ball } = run;
  let radius = Math.max(BALL_R, 5.2 / scale);
  let alpha = 1;
  if (run.phase === 'sunk') {
    const k = clamp(run.sinkT / 0.34, 0, 1);
    radius *= 1 - k * 0.82;
    alpha = 1 - k * 0.72;
  }
  ctx.save();
  ctx.globalAlpha = alpha;
  // Drop shadow
  ctx.fillStyle = withAlpha(pal.ink, 0.24);
  ctx.beginPath();
  ctx.ellipse(ball.x + radius * 0.32, ball.y + radius * 0.62, radius * 0.94, radius * 0.55, 0, 0, TAU);
  ctx.fill();
  // Paper ball body
  ctx.beginPath();
  ctx.arc(ball.x, ball.y, radius, 0, TAU);
  ctx.fillStyle = pal.white;
  ctx.fill();
  ctx.save();
  ctx.clip();
  const grad = ctx.createRadialGradient(
    ball.x - radius * 0.35,
    ball.y - radius * 0.4,
    radius * 0.1,
    ball.x,
    ball.y,
    radius * 1.08,
  );
  grad.addColorStop(0, pal.white);
  grad.addColorStop(1, pal.paperDeep);
  ctx.fillStyle = grad;
  ctx.fillRect(ball.x - radius - 2, ball.y - radius - 2, radius * 2 + 4, radius * 2 + 4);
  // Folded coral seam
  ctx.strokeStyle = pal.coral;
  ctx.lineWidth = Math.max(2, radius * 0.24);
  ctx.beginPath();
  ctx.arc(ball.x - radius * 0.92, ball.y + radius * 0.28, radius * 1.18, -0.62, 0.62);
  ctx.stroke();
  ctx.strokeStyle = withAlpha(pal.ink, 0.24);
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(ball.x - radius * 0.92, ball.y + radius * 0.28, radius * 1.18, -0.3, 0.34);
  ctx.stroke();
  // Dimples
  ctx.fillStyle = withAlpha(pal.ink, 0.3);
  const dimples: Array<[number, number, number]> = [
    [0.24, -0.32, 0.09],
    [0.52, -0.02, 0.08],
    [0.18, 0.46, 0.08],
    [0.5, 0.44, 0.07],
  ];
  for (const [dx, dy, dr] of dimples) {
    ctx.beginPath();
    ctx.arc(ball.x + dx * radius, ball.y + dy * radius, dr * radius, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
  ctx.strokeStyle = pal.ink;
  ctx.lineWidth = Math.max(2.2, 2.6);
  ctx.beginPath();
  ctx.arc(ball.x, ball.y, radius, 0, TAU);
  ctx.stroke();
  ctx.restore();
}

function drawFx(ctx: CanvasRenderingContext2D, run: GolfRun): void {
  for (const f of run.fx) {
    const k = clamp(f.life / f.max, 0, 1);
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - k * k);
    if (f.shape === 'ring') {
      const r = f.size + f.grow * f.life;
      ctx.strokeStyle = f.color;
      ctx.lineWidth = Math.max(1, 4.2 * (1 - k));
      ctx.beginPath();
      ctx.ellipse(f.x, f.y, r, r * 0.72, 0, 0, TAU);
      ctx.stroke();
    } else {
      ctx.translate(f.x, f.y);
      ctx.rotate(f.rot);
      ctx.fillStyle = f.color;
      if (f.shape === 'square') {
        ctx.fillRect(-f.size / 2, -f.size / 2, f.size, f.size);
      } else if (f.shape === 'tri') {
        ctx.beginPath();
        ctx.moveTo(0, -f.size * 0.68);
        ctx.lineTo(f.size * 0.68, f.size * 0.52);
        ctx.lineTo(-f.size * 0.68, f.size * 0.52);
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.arc(0, 0, f.size * 0.48, 0, TAU);
        ctx.fill();
      }
    }
    ctx.restore();
  }
}

export function drawGolf(
  ctx: CanvasRenderingContext2D,
  run: GolfRun,
  W: number,
  H: number,
  pal: CanvasPalette,
  reduced: boolean,
  view: FieldView,
): void {
  const hole = GOLF_HOLES[run.holeIndex];
  const t = run.time;
  const { scale: s, ox, oy } = view;

  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = pal.paper;
  ctx.fillRect(0, 0, W, H);

  // Loose desk papers behind the course sheet.
  fillPoly(
    ctx,
    [
      [-40, H * 0.16],
      [W * 0.2, -36],
      [W * 0.31, -36],
      [W * 0.04, H * 0.3],
    ],
    withAlpha(pal.sage, 0.22),
  );
  fillPoly(
    ctx,
    [
      [W + 40, H * 0.62],
      [W * 0.82, H + 36],
      [W * 0.7, H + 36],
      [W * 0.94, H * 0.56],
    ],
    withAlpha(pal.honey, 0.26),
  );
  fillPoly(
    ctx,
    [
      [-30, H * 0.82],
      [W * 0.16, H * 0.94],
      [W * 0.1, H + 30],
      [-30, H + 30],
    ],
    withAlpha(pal.sky, 0.16),
  );

  // White sheet and soft shadow around the course.
  const fw = GOLF_W * s;
  const fh = GOLF_H * s;
  ctx.save();
  ctx.fillStyle = withAlpha(pal.ink, 0.16);
  roundRect(ctx, ox - 4, oy + 3, fw + 16, fh + 18, 13);
  ctx.fill();
  ctx.fillStyle = pal.white;
  roundRect(ctx, ox - 9, oy - 9, fw + 18, fh + 18, 12);
  ctx.fill();
  ctx.strokeStyle = pal.paperEdge;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.restore();

  ctx.save();
  ctx.beginPath();
  roundRect(ctx, ox, oy, fw, fh, 7);
  ctx.clip();
  ctx.translate(ox, oy);
  ctx.scale(s, s);

  // Tracing-paper green.
  ctx.fillStyle = pal.white;
  ctx.fillRect(0, 0, GOLF_W, GOLF_H);
  ctx.fillStyle = withAlpha(pal.sage, 0.36);
  ctx.fillRect(0, 0, GOLF_W, GOLF_H);
  for (let i = 0; i < 10; i += 2) {
    ctx.fillStyle = withAlpha(pal.sageDeep, 0.06);
    ctx.fillRect(i * 100, 0, 100, GOLF_H);
  }
  // Paper fibres.
  ctx.fillStyle = withAlpha(pal.sageDeep, 0.2);
  for (let i = 0; i < 90; i += 1) {
    const fx = hash01(19, i * 2) * GOLF_W;
    const fy = hash01(23, i * 2 + 1) * GOLF_H;
    ctx.fillRect(fx, fy, 2.2, 2.2);
  }
  // Large editorial watermark: hole number bottom right.
  ctx.save();
  ctx.fillStyle = withAlpha(pal.sageDeep, 0.18);
  ctx.font = '700 108px "Fraunces Variable", Georgia, serif';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(`0${run.holeIndex + 1}`, GOLF_W - 26, GOLF_H - 20);
  ctx.fillStyle = withAlpha(pal.ink, 0.34);
  ctx.font = '700 16px "DM Sans Variable", "Segoe UI", sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(hole.name.toUpperCase(), 30, 38);
  ctx.restore();

  // Faint fold creases.
  ctx.strokeStyle = withAlpha(pal.white, 0.42);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(330, 0);
  ctx.moveTo(GOLF_W - 260, GOLF_H);
  ctx.lineTo(GOLF_W, GOLF_H - 180);
  ctx.stroke();

  for (let i = 0; i < hole.sands.length; i += 1) {
    const r = hole.sands[i];
    drawSand(ctx, r.x, r.y, r.w, r.h, pal, i + 1 + run.holeIndex * 7);
  }
  for (let i = 0; i < hole.waters.length; i += 1) {
    const r = hole.waters[i];
    drawWater(ctx, r.x, r.y, r.w, r.h, pal, t, i + 1 + run.holeIndex * 5, reduced);
  }
  for (const r of hole.walls) {
    drawWall(ctx, r.x, r.y, r.w, r.h, pal);
  }

  // Tee marker.
  ctx.save();
  ctx.strokeStyle = withAlpha(pal.ink, 0.4);
  ctx.lineWidth = 2.2;
  ctx.setLineDash([6, 6]);
  ctx.beginPath();
  ctx.arc(hole.tee.x, hole.tee.y, 21, 0, TAU);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = withAlpha(pal.white, 0.75);
  ctx.beginPath();
  ctx.arc(hole.tee.x, hole.tee.y, 10, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = withAlpha(pal.ink, 0.35);
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.restore();

  drawCup(ctx, hole.cup.x, hole.cup.y, run.holeIndex, pal, t, reduced);
  drawAimGuide(ctx, run, pal);
  drawBall(ctx, run, pal, s);
  drawFx(ctx, run);

  // Crisp ink edge of the sheet.
  ctx.strokeStyle = withAlpha(pal.ink, 0.55);
  ctx.lineWidth = 3 / s;
  ctx.strokeRect(1.5 / s, 1.5 / s, GOLF_W - 3 / s, GOLF_H - 3 / s);
  ctx.restore();
}

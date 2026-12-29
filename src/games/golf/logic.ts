/** Paper Golf — hole data, tabletop putting physics and round scoring. */

export interface Vec {
  x: number;
  y: number;
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface GolfHole {
  id: string;
  name: string;
  par: number;
  tee: Vec;
  cup: Vec;
  walls: Rect[];
  waters: Rect[];
  sands: Rect[];
  hint: string;
}

export const GOLF_W = 1000;
export const GOLF_H = 640;

export const BALL_R = 9;
export const CUP_R = 19;
export const MAX_STROKES = 8;

export const GREEN_FRICTION = 640;
export const SAND_FRICTION = 1500;
export const STOP_SPEED = 7;
export const WALL_RESTITUTION = 0.78;
export const MAX_PUTT_SPEED = 1040;
export const MIN_PUTT_SPEED = 70;
export const CAPTURE_SPEED = 680;
export const CUP_CAPTURE_RADIUS = 13.5;
export const CUP_LIP_RADIUS = 17;
export const DRAG_MAX = 190;
export const PHYSICS_DT = 1 / 180;
export const SINK_SECONDS = 0.75;

export const GOLF_HOLES: GolfHole[] = [
  {
    id: 'first-fold',
    name: 'First Fold',
    par: 2,
    tee: { x: 160, y: 430 },
    cup: { x: 830, y: 250 },
    walls: [],
    waters: [{ x: 610, y: 70, w: 210, h: 95 }],
    sands: [{ x: 430, y: 330, w: 120, h: 130 }],
    hint: 'A wide opening green. The sand patch drags — graze it or roll right through.',
  },
  {
    id: 'elbow',
    name: 'The Elbow',
    par: 3,
    tee: { x: 160, y: 500 },
    cup: { x: 840, y: 160 },
    walls: [{ x: 360, y: 300, w: 640, h: 28 }],
    waters: [{ x: 430, y: 450, w: 420, h: 140 }],
    sands: [{ x: 70, y: 250, w: 160, h: 110 }],
    hint: 'The long wall turns the hole. Slip up the left gap, then travel right along the top.',
  },
  {
    id: 'hourglass',
    name: 'The Hourglass',
    par: 3,
    tee: { x: 140, y: 320 },
    cup: { x: 860, y: 320 },
    walls: [
      { x: 360, y: 0, w: 28, h: 250 },
      { x: 360, y: 390, w: 28, h: 250 },
      { x: 610, y: 0, w: 28, h: 200 },
      { x: 610, y: 440, w: 28, h: 200 },
    ],
    waters: [
      { x: 430, y: 45, w: 140, h: 115 },
      { x: 430, y: 480, w: 140, h: 115 },
    ],
    sands: [{ x: 440, y: 307, w: 92, h: 26 }],
    hint: 'Two gaps line up across the middle. A straight, firm putt can thread both.',
  },
  {
    id: 'bend',
    name: 'The Bend',
    par: 4,
    tee: { x: 140, y: 520 },
    cup: { x: 850, y: 130 },
    walls: [
      { x: 300, y: 0, w: 28, h: 420 },
      { x: 610, y: 220, w: 28, h: 420 },
    ],
    waters: [{ x: 680, y: 345, w: 280, h: 190 }],
    sands: [{ x: 392, y: 250, w: 150, h: 90 }],
    hint: 'Under the first wall, up the sandy corridor, then over the second wall to the cup.',
  },
  {
    id: 'paper-pond',
    name: 'The Paper Pond',
    par: 3,
    tee: { x: 140, y: 320 },
    cup: { x: 800, y: 320 },
    walls: [
      { x: 486, y: 0, w: 26, h: 270 },
      { x: 486, y: 370, w: 26, h: 270 },
    ],
    waters: [
      { x: 560, y: 0, w: 440, h: 238 },
      { x: 560, y: 402, w: 440, h: 238 },
    ],
    sands: [{ x: 190, y: 60, w: 170, h: 120 }],
    hint: 'Thread the narrow wall gate, then keep the ball in the channel between two ponds.',
  },
  {
    id: 'long-fold',
    name: 'The Long Fold',
    par: 5,
    tee: { x: 140, y: 100 },
    cup: { x: 850, y: 535 },
    walls: [
      { x: 240, y: 200, w: 760, h: 26 },
      { x: 0, y: 400, w: 740, h: 26 },
    ],
    waters: [{ x: 500, y: 320, w: 190, h: 60 }],
    sands: [{ x: 380, y: 455, w: 200, h: 120 }],
    hint: 'Drop through the left gap, cross the middle above the pond, then down the right side.',
  },
];

export const GOLF_TOTAL_PAR = GOLF_HOLES.reduce((sum, hole) => sum + hole.par, 0);

export interface GolfBallState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  lastSafeX: number;
  lastSafeY: number;
  inSand: boolean;
}

export interface GolfStepEvents {
  wall: boolean;
  water: boolean;
  sand: boolean;
  sunk: boolean;
  rim: boolean;
}

export function pointInRect(x: number, y: number, r: Rect): boolean {
  return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
}

export function makeBall(hole: GolfHole): GolfBallState {
  return {
    x: hole.tee.x,
    y: hole.tee.y,
    vx: 0,
    vy: 0,
    lastSafeX: hole.tee.x,
    lastSafeY: hole.tee.y,
    inSand: hole.sands.some((s) => pointInRect(hole.tee.x, hole.tee.y, s)),
  };
}

export function puttSpeed(power: number): number {
  return Math.max(MIN_PUTT_SPEED, Math.min(1, Math.max(0, power)) * MAX_PUTT_SPEED);
}

/** Slingshot aiming: drag away from the ball, release to send it the other way. */
export function aimFromDrag(
  ball: Vec,
  pointer: Vec,
  fallbackAngle: number,
): { angle: number; power: number; length: number } {
  const dx = ball.x - pointer.x;
  const dy = ball.y - pointer.y;
  const length = Math.hypot(dx, dy);
  if (length < 6) return { angle: fallbackAngle, power: 0, length };
  return { angle: Math.atan2(dy, dx), power: Math.min(1, length / DRAG_MAX), length };
}

export function launchBall(ball: GolfBallState, angle: number, power: number): void {
  const speed = puttSpeed(power);
  ball.vx = Math.cos(angle) * speed;
  ball.vy = Math.sin(angle) * speed;
}

function reflect(value: number): number {
  return -value * WALL_RESTITUTION;
}

function collideWall(ball: GolfBallState, wall: Rect): boolean {
  const left = wall.x;
  const right = wall.x + wall.w;
  const top = wall.y;
  const bottom = wall.y + wall.h;
  const cx = Math.max(left, Math.min(ball.x, right));
  const cy = Math.max(top, Math.min(ball.y, bottom));
  const dx = ball.x - cx;
  const dy = ball.y - cy;
  const d2 = dx * dx + dy * dy;
  if (d2 >= BALL_R * BALL_R) return false;

  let nx: number;
  let ny: number;
  let penetration: number;
  if (d2 > 1e-8) {
    const d = Math.sqrt(d2);
    nx = dx / d;
    ny = dy / d;
    penetration = BALL_R - d;
  } else {
    // Centre is inside the wall: leave through the nearest face.
    const toLeft = ball.x - left;
    const toRight = right - ball.x;
    const toTop = ball.y - top;
    const toBottom = bottom - ball.y;
    const min = Math.min(toLeft, toRight, toTop, toBottom);
    if (min === toLeft) {
      nx = -1;
      ny = 0;
      penetration = toLeft + BALL_R;
    } else if (min === toRight) {
      nx = 1;
      ny = 0;
      penetration = toRight + BALL_R;
    } else if (min === toTop) {
      nx = 0;
      ny = -1;
      penetration = toTop + BALL_R;
    } else {
      nx = 0;
      ny = 1;
      penetration = toBottom + BALL_R;
    }
  }
  ball.x += nx * penetration;
  ball.y += ny * penetration;
  const vn = ball.vx * nx + ball.vy * ny;
  if (vn < 0) {
    ball.vx -= (1 + WALL_RESTITUTION) * vn * nx;
    ball.vy -= (1 + WALL_RESTITUTION) * vn * ny;
    // A touch of tangential drag so long rail runs settle.
    const tx = -ny;
    const ty = nx;
    const vt = ball.vx * tx + ball.vy * ty;
    ball.vx -= vt * 0.03 * tx;
    ball.vy -= vt * 0.03 * ty;
    return true;
  }
  return false;
}

/**
 * Advances the ball by a fixed physics step. Mutates `ball`; the caller watches
 * the returned events for sounds, water resets and hole completion.
 */
export function stepBall(ball: GolfBallState, hole: GolfHole, dt: number): GolfStepEvents {
  const events: GolfStepEvents = { wall: false, water: false, sand: false, sunk: false, rim: false };

  ball.inSand = hole.sands.some((s) => pointInRect(ball.x, ball.y, s));
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > 0) {
    const decel = ball.inSand ? SAND_FRICTION : GREEN_FRICTION;
    const next = speed - decel * dt;
    if (next <= STOP_SPEED) {
      ball.vx = 0;
      ball.vy = 0;
    } else {
      const k = next / speed;
      ball.vx *= k;
      ball.vy *= k;
    }
  }

  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;

  // Tabletop edge.
  if (ball.x < BALL_R) {
    ball.x = BALL_R;
    if (ball.vx < 0) {
      ball.vx = reflect(ball.vx);
      events.wall = true;
    }
  } else if (ball.x > GOLF_W - BALL_R) {
    ball.x = GOLF_W - BALL_R;
    if (ball.vx > 0) {
      ball.vx = reflect(ball.vx);
      events.wall = true;
    }
  }
  if (ball.y < BALL_R) {
    ball.y = BALL_R;
    if (ball.vy < 0) {
      ball.vy = reflect(ball.vy);
      events.wall = true;
    }
  } else if (ball.y > GOLF_H - BALL_R) {
    ball.y = GOLF_H - BALL_R;
    if (ball.vy > 0) {
      ball.vy = reflect(ball.vy);
      events.wall = true;
    }
  }

  for (const wall of hole.walls) {
    if (collideWall(ball, wall)) events.wall = true;
  }

  ball.inSand = hole.sands.some((s) => pointInRect(ball.x, ball.y, s));
  events.sand = ball.inSand;

  if (hole.waters.some((w) => pointInRect(ball.x, ball.y, w))) {
    ball.vx = 0;
    ball.vy = 0;
    events.water = true;
    return events;
  }

  const dx = hole.cup.x - ball.x;
  const dy = hole.cup.y - ball.y;
  const dist = Math.hypot(dx, dy);
  const liveSpeed = Math.hypot(ball.vx, ball.vy);

  if (dist <= CUP_CAPTURE_RADIUS && liveSpeed <= CAPTURE_SPEED) {
    ball.x = hole.cup.x;
    ball.y = hole.cup.y;
    ball.vx = 0;
    ball.vy = 0;
    events.sunk = true;
    return events;
  }

  // Too much pace to drop: clip the rim and spin away.
  if (dist < CUP_LIP_RADIUS && liveSpeed > CAPTURE_SPEED) {
    let nx: number;
    let ny: number;
    if (dist > 1e-4) {
      nx = (ball.x - hole.cup.x) / dist;
      ny = (ball.y - hole.cup.y) / dist;
    } else {
      nx = -ball.vx / liveSpeed;
      ny = -ball.vy / liveSpeed;
    }
    ball.x = hole.cup.x + nx * CUP_LIP_RADIUS;
    ball.y = hole.cup.y + ny * CUP_LIP_RADIUS;
    const radial = ball.vx * nx + ball.vy * ny;
    if (radial < 0) {
      ball.vx -= 1.55 * radial * nx;
      ball.vy -= 1.55 * radial * ny;
    }
    events.rim = true;
    events.wall = true;
  }

  return events;
}

/* ————————————————————————— Round scoring ————————————————————————— */

export function holePoints(strokes: number, par: number): number {
  const base = Math.max(0, 200 + (par - strokes) * 35);
  const aceBonus = strokes === 1 ? 50 : 0;
  return base + aceBonus;
}

export function roundPoints(strokesByHole: ReadonlyArray<number | undefined>): number {
  return GOLF_HOLES.reduce((sum, hole, i) => {
    const strokes = strokesByHole[i];
    return strokes === undefined ? sum : sum + holePoints(strokes, hole.par);
  }, 0);
}

export function roundToPar(strokesByHole: ReadonlyArray<number | undefined>): number {
  return GOLF_HOLES.reduce((sum, hole, i) => {
    const strokes = strokesByHole[i];
    return strokes === undefined ? sum : sum + strokes - hole.par;
  }, 0);
}

export function formatToPar(diff: number): string {
  if (diff === 0) return 'E';
  return diff > 0 ? `+${diff}` : `−${Math.abs(diff)}`;
}

export function formatGolfLabel(score: number, toParValue: number, strokes: number): string {
  return `${score} pts · ${formatToPar(toParValue)} · ${strokes} ${strokes === 1 ? 'stroke' : 'strokes'}`;
}

export function holeScoreName(strokes: number, par: number, pickedUp = false): string {
  if (strokes === 1) return 'Hole in one!';
  if (pickedUp) return 'Picked up';
  const diff = strokes - par;
  if (diff <= -3) return 'Albatross';
  if (diff === -2) return 'Eagle';
  if (diff === -1) return 'Birdie';
  if (diff === 0) return 'Par';
  if (diff === 1) return 'Bogey';
  if (diff === 2) return 'Double bogey';
  return `+${diff}`;
}

export interface GolfRoundSummary {
  score: number;
  toPar: number;
  strokes: number;
  aces: number;
  stamp: string;
  title: string;
  lead: string;
  eyebrow: string;
}

export function summarizeRound(strokesByHole: number[], pickedUp: boolean[]): GolfRoundSummary {
  const score = roundPoints(strokesByHole);
  const toPar = roundToPar(strokesByHole);
  const strokes = strokesByHole.reduce((sum, n) => sum + n, 0);
  const aces = strokesByHole.filter((n, i) => n === 1 && !pickedUp[i]).length;
  const stamp = aces > 0 ? 'Ace' : toPar < 0 ? 'Under' : toPar === 0 ? 'Even' : formatToPar(toPar);
  let title: string;
  let lead: string;
  if (aces >= 3) {
    title = `${aces} aces in one round.`;
    lead = 'Three or more holes folded in a single stroke each. That is a scorecard worth framing above the desk.';
  } else if (aces === 2) {
    title = 'Two aces in one round.';
    lead = 'Two holes folded in a single stroke each. That is a scorecard worth pinning above the desk.';
  } else if (aces === 1) {
    title = 'A hole in one.';
    lead =
      toPar <= 0
        ? 'One perfect putt carried the whole round, and the rest of the card held steady beside it.'
        : 'One perfect putt to remember. The other five holes can be folded again on another afternoon.';
  } else if (toPar <= -3) {
    title = 'The course, neatly folded.';
    lead = 'Three shots or better under par across the six holes. Few rounds ever read this cleanly.';
  } else if (toPar < 0) {
    title = 'Under par on the paper.';
    lead = 'More birdies than bogeys and a card that sits below level. The table has been kind.';
  } else if (toPar === 0) {
    title = 'Right on par.';
    lead = 'Six holes, twenty strokes, level with the card. A steady round of small, tidy decisions.';
  } else if (toPar <= 3) {
    title = 'A few loose creases.';
    lead = 'Close to level par. A softer touch near the ponds and a shorter backswing on the sand will trim it.';
  } else {
    title = 'Room for another round.';
    lead = 'The tabletop keeps its secrets for now. Use shorter putts, let the walls do the turning, and try again.';
  }
  return {
    score,
    toPar,
    strokes,
    aces,
    stamp,
    title,
    lead,
    eyebrow: `Round complete · ${formatToPar(toPar)}`,
  };
}

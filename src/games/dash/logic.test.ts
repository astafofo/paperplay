import { describe, expect, it } from 'vitest';
import {
  DASH_DOUBLE_JUMP,
  DASH_GRAVITY,
  DASH_JUMP,
  DASH_PX_PER_METRE,
  DASH_TUCK_TIME,
  boxesOverlap,
  dashSpeedWorld,
  foxBox,
  jumpApex,
  metresFromWorld,
  obstacleBox,
  scoreDashRun,
  stepFoxAir,
  type Box,
  type DashObstacle,
} from './logic';

function obstacle(patch: Partial<DashObstacle>): DashObstacle {
  return { id: 1, kind: 'rock', x: 100, w: 40, h: 30, phase: 0, ...patch };
}

describe('metresFromWorld', () => {
  it('converts world pixels to whole metres, rounding down', () => {
    expect(DASH_PX_PER_METRE).toBe(60);
    expect(metresFromWorld(0)).toBe(0);
    expect(metresFromWorld(59.99)).toBe(0);
    expect(metresFromWorld(60)).toBe(1);
    expect(metresFromWorld(119)).toBe(1);
    expect(metresFromWorld(120)).toBe(2);
    expect(metresFromWorld(6034)).toBe(100);
  });

  it('never reports negative distance', () => {
    expect(metresFromWorld(-1)).toBe(0);
    expect(metresFromWorld(-600)).toBe(0);
  });
});

describe('dashSpeedWorld', () => {
  it('starts at base pace and ramps linearly with distance', () => {
    expect(dashSpeedWorld(0)).toBe(330);
    expect(dashSpeedWorld(100)).toBeCloseTo(420, 6);
    expect(dashSpeedWorld(200)).toBeCloseTo(510, 6);
    expect(dashSpeedWorld(330)).toBeCloseTo(627, 6);
  });

  it('caps at double pace (660 px/s)', () => {
    expect(dashSpeedWorld(366.6667)).toBeCloseTo(660, 3);
    expect(dashSpeedWorld(400)).toBe(660);
    expect(dashSpeedWorld(100000)).toBe(660);
    expect(dashSpeedWorld(Infinity)).toBe(660);
  });

  it('treats negative distances as the starting line', () => {
    expect(dashSpeedWorld(-100)).toBe(330);
    expect(dashSpeedWorld(-0.1)).toBe(330);
  });
});

describe('scoreDashRun', () => {
  it('adds five points per crane and floors the total', () => {
    expect(scoreDashRun(0, 0)).toBe(0);
    expect(scoreDashRun(123.9, 0)).toBe(123);
    expect(scoreDashRun(100.2, 3)).toBe(115);
    expect(scoreDashRun(300, 12)).toBe(360);
  });

  it('clamps negative runs to zero', () => {
    expect(scoreDashRun(-50, 0)).toBe(0);
    expect(scoreDashRun(-50, 2)).toBe(0);
    expect(scoreDashRun(10, -4)).toBe(0);
    expect(scoreDashRun(10, -1)).toBe(5);
  });
});

describe('boxesOverlap', () => {
  const base: Box = { x: 0, y: 0, w: 10, h: 10 };

  it('detects overlapping, contained and identical boxes', () => {
    expect(boxesOverlap(base, { x: 5, y: 5, w: 10, h: 10 })).toBe(true);
    expect(boxesOverlap(base, { x: 2, y: 2, w: 3, h: 3 })).toBe(true);
    expect(boxesOverlap(base, { x: 0, y: 0, w: 10, h: 10 })).toBe(true);
    expect(boxesOverlap({ x: 5, y: 5, w: 10, h: 10 }, base)).toBe(true);
  });

  it('treats touching edges as not overlapping', () => {
    expect(boxesOverlap(base, { x: 10, y: 0, w: 10, h: 10 })).toBe(false);
    expect(boxesOverlap(base, { x: 0, y: 10, w: 10, h: 10 })).toBe(false);
    expect(boxesOverlap(base, { x: -10, y: 0, w: 10, h: 10 })).toBe(false);
    expect(boxesOverlap(base, { x: 0, y: -10, w: 10, h: 10 })).toBe(false);
  });

  it('rejects separated boxes and zero-area boxes', () => {
    expect(boxesOverlap(base, { x: 20, y: 20, w: 10, h: 10 })).toBe(false);
    expect(boxesOverlap(base, { x: 11, y: 0, w: 10, h: 10 })).toBe(false);
    expect(boxesOverlap(base, { x: 0, y: 11, w: 10, h: 10 })).toBe(false);
    expect(boxesOverlap(base, { x: 0, y: 0, w: 0, h: 10 })).toBe(false);
    expect(boxesOverlap(base, { x: 0, y: 0, w: 10, h: 0 })).toBe(false);
  });
});

describe('foxBox', () => {
  it('centres the standing fox on its x position and lifts it by foxY', () => {
    expect(foxBox(100, 300, 0, 1, false)).toEqual({ x: 81, y: 250, w: 38, h: 50 });
    expect(foxBox(100, 300, 40, 1, false)).toEqual({ x: 81, y: 210, w: 38, h: 50 });
  });

  it('tucks into a wider, shorter hitbox with the feet in the same place', () => {
    const standing = foxBox(100, 300, 40, 1, false);
    const tucked = foxBox(100, 300, 40, 1, true);
    expect(tucked).toEqual({ x: 77, y: 233, w: 46, h: 27 });
    expect(tucked.x + tucked.w / 2).toBe(standing.x + standing.w / 2);
    expect(tucked.y + tucked.h).toBe(standing.y + standing.h);
    expect(tucked.w).toBeGreaterThan(standing.w);
    expect(tucked.h).toBeLessThan(standing.h);
  });

  it('scales both dimensions and the centre offset by the unit scale', () => {
    expect(foxBox(100, 300, 40, 0.5, false)).toEqual({ x: 90.5, y: 235, w: 19, h: 25 });
    expect(foxBox(100, 300, 40, 2, true)).toEqual({ x: 54, y: 206, w: 92, h: 54 });
    expect(DASH_TUCK_TIME).toBeGreaterThan(0);
  });
});

describe('obstacleBox', () => {
  const groundY = 300;

  it('anchors ground hazards to the ground line', () => {
    for (const kind of ['rock', 'stump', 'crate'] as const) {
      const ob = obstacle({ kind, x: 120, w: 50, h: 40 });
      expect(obstacleBox(ob, groundY)).toEqual({ x: 120, y: 260, w: 50, h: 40 });
    }
  });

  it('treats a crane as a ground-anchored box of its drawn height', () => {
    const crane = obstacle({ kind: 'crane', x: 200, w: 36, h: 28, heightAbove: 140 });
    expect(obstacleBox(crane, groundY)).toEqual({ x: 200, y: 272, w: 36, h: 28 });
  });

  it('leaves clearance under a banner from the top of the screen', () => {
    const banner = obstacle({ kind: 'banner', x: 80, w: 20, h: 90 });
    expect(obstacleBox(banner, groundY)).toEqual({ x: 80, y: 0, w: 20, h: 210 });
  });

  it('clamps a banner that hangs to or below the ground to zero height', () => {
    expect(obstacleBox(obstacle({ kind: 'banner', h: 300 }), groundY)).toEqual({ x: 100, y: 0, w: 40, h: 0 });
    expect(obstacleBox(obstacle({ kind: 'banner', h: 400 }), groundY)).toEqual({ x: 100, y: 0, w: 40, h: 0 });
  });
});

describe('jumpApex', () => {
  it('matches the analytic peak for single and double jumps at scale 1', () => {
    expect(DASH_GRAVITY).toBe(2400);
    expect(jumpApex(1)).toBeCloseTo((DASH_JUMP * DASH_JUMP) / (2 * DASH_GRAVITY), 6);
    expect(jumpApex(1, true)).toBeCloseTo((DASH_DOUBLE_JUMP * DASH_DOUBLE_JUMP) / (2 * DASH_GRAVITY), 6);
    expect(jumpApex(1)).toBeCloseTo(143.5208, 3);
    expect(jumpApex(1, true)).toBeCloseTo(117.1875, 6);
  });

  it('scales apex linearly with the unit scale u', () => {
    expect(jumpApex(2)).toBeCloseTo(jumpApex(1) * 2, 6);
    expect(jumpApex(0.5)).toBeCloseTo(jumpApex(1) * 0.5, 6);
    expect(jumpApex(2, true)).toBeCloseTo(jumpApex(1, true) * 2, 6);
    expect(jumpApex(3, true)).toBeGreaterThan(jumpApex(1, true));
  });

  it('peaks higher on the first jump than the double jump at the same scale', () => {
    for (const u of [0.5, 1, 1.5, 2]) {
      expect(jumpApex(u)).toBeGreaterThan(jumpApex(u, true));
    }
  });
});

describe('stepFoxAir', () => {
  const U = 1;
  const DT = 1 / 60;

  function simulate(dt: number, u = U, start = { foxY: 1, foxVY: -DASH_JUMP * u }) {
    const fox = { ...start };
    let maxY = fox.foxY;
    let steps = 0;
    let landed = false;
    let firstY = fox.foxY;
    while (!landed && steps < 10000) {
      landed = stepFoxAir(fox, dt, u);
      if (steps === 0) firstY = fox.foxY;
      maxY = Math.max(maxY, fox.foxY);
      steps += 1;
    }
    return { fox, maxY, firstY, time: steps * dt, landed };
  }

  it('lifts off on the very first step instead of clamping back to the ground', () => {
    const fox = { foxY: 1, foxVY: -DASH_JUMP * U };
    const landed = stepFoxAir(fox, DT, U);
    expect(landed).toBe(false);
    expect(fox.foxY).toBeGreaterThan(10);
    expect(fox.foxY).toBeCloseTo(1 + DASH_JUMP * DT - 0.5 * DASH_GRAVITY * DT * DT, 6);
    expect(fox.foxVY).toBeCloseTo(-DASH_JUMP + DASH_GRAVITY * DT, 6);
  });

  it('rises to the analytic apex, then lands and resets on descent', () => {
    const run = simulate(1 / 240);
    expect(run.landed).toBe(true);
    expect(run.maxY).toBeCloseTo(jumpApex(U) + 1, 0);
    expect(run.maxY).toBeGreaterThan(jumpApex(U));
    // Half of the flight is spent rising; the fox must not be snapped down while foxVY is negative.
    expect(run.time).toBeGreaterThan((2 * DASH_JUMP) / DASH_GRAVITY - 0.02);
    expect(run.time).toBeLessThan((2 * DASH_JUMP) / DASH_GRAVITY + 0.05);
    expect(run.fox).toEqual({ foxY: 0, foxVY: 0 });
    expect(run.firstY).toBeGreaterThan(1);
  });

  it('keeps the same arc at 60 fps, 120 fps and 240 fps', () => {
    const a = simulate(1 / 60);
    const b = simulate(1 / 120);
    const c = simulate(1 / 240);
    expect(Math.abs(a.maxY - c.maxY)).toBeLessThan(0.5);
    expect(Math.abs(b.maxY - c.maxY)).toBeLessThan(0.2);
    expect(Math.abs(a.time - c.time)).toBeLessThan(1 / 60 + 1e-9);
    expect(a.landed && b.landed && c.landed).toBe(true);
  });

  it('scales the apex linearly with the unit scale u', () => {
    const small = simulate(1 / 240, 0.7);
    const large = simulate(1 / 240, 1.18);
    expect(small.maxY).toBeCloseTo(jumpApex(0.7) + 1, 0);
    expect(large.maxY).toBeCloseTo(jumpApex(1.18) + 1, 0);
    expect(large.maxY / small.maxY).toBeGreaterThan(1.5);
  });

  it('falls faster when a mid-air tuck adds downward velocity', () => {
    const plain = { foxY: 1, foxVY: -DASH_JUMP * U };
    const tucked = { foxY: 1, foxVY: -DASH_JUMP * U };
    let plainSteps = 0;
    let tuckedSteps = 0;
    for (let i = 0; i < 400; i += 1) {
      if (tucked.foxVY < 0 && i === 12) tucked.foxVY += 1100 * U;
      if (!stepFoxAir(tucked, DT, U)) tuckedSteps += 1;
      else break;
    }
    let landed = false;
    while (!landed && plainSteps < 400) {
      landed = stepFoxAir(plain, DT, U);
      plainSteps += 1;
    }
    expect(tuckedSteps).toBeLessThan(plainSteps - 8);
  });

  it('lets a double jump gain extra height mid-rise', () => {
    const fox = { foxY: 1, foxVY: -DASH_JUMP * U };
    for (let i = 0; i < 15; i += 1) stepFoxAir(fox, DT, U);
    const heightBefore = fox.foxY;
    expect(heightBefore).toBeGreaterThan(50);
    // pressJump() overwrites velocity with the weaker double-jump impulse.
    fox.foxVY = -DASH_DOUBLE_JUMP * U;
    let maxY = fox.foxY;
    let landed = false;
    let steps = 0;
    while (!landed && steps < 200) {
      landed = stepFoxAir(fox, DT, U);
      maxY = Math.max(maxY, fox.foxY);
      steps += 1;
    }
    expect(landed).toBe(true);
    expect(maxY).toBeGreaterThan(jumpApex(U));
    expect(maxY).toBeGreaterThan(jumpApex(U, true));
    expect(maxY).toBeLessThan(heightBefore + jumpApex(U, true) + 2);
  });
});

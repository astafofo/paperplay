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

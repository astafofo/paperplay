import { describe, expect, it } from 'vitest';
import {
  BALL_R,
  GOLF_H,
  GOLF_HOLES,
  GOLF_TOTAL_PAR,
  GOLF_W,
  MAX_PUTT_SPEED,
  PHYSICS_DT,
  SAND_FRICTION,
  aimFromDrag,
  formatGolfLabel,
  formatToPar,
  holePoints,
  holeScoreName,
  launchBall,
  makeBall,
  puttSpeed,
  roundPoints,
  roundToPar,
  stepBall,
  summarizeRound,
  type GolfBallState,
  type GolfHole,
} from './logic';

function putt(hole: GolfHole, angle: number, power: number): GolfBallState {
  const ball = makeBall(hole);
  launchBall(ball, angle, power);
  return ball;
}

function aimAt(from: { x: number; y: number }, to: { x: number; y: number }): number {
  return Math.atan2(to.y - from.y, to.x - from.x);
}

interface ShotOutcome {
  ball: GolfBallState;
  sunk: boolean;
  water: boolean;
  wall: boolean;
  steps: number;
}

/** Rolls a ball until it sinks, falls in water, or comes to rest. */
function roll(hole: GolfHole, ball: GolfBallState, maxSteps = 4000): ShotOutcome {
  let sunk = false;
  let water = false;
  let wall = false;
  let steps = 0;
  for (; steps < maxSteps; steps += 1) {
    const ev = stepBall(ball, hole, PHYSICS_DT);
    if (ev.wall) wall = true;
    if (ev.water) {
      water = true;
      break;
    }
    if (ev.sunk) {
      sunk = true;
      break;
    }
    if (ball.vx === 0 && ball.vy === 0) break;
  }
  return { ball, sunk, water, wall, steps };
}

describe('hole data', () => {
  it('has six holes totalling par 20', () => {
    expect(GOLF_HOLES).toHaveLength(6);
    expect(GOLF_HOLES.map((h) => h.par)).toEqual([2, 3, 3, 4, 3, 5]);
    expect(GOLF_TOTAL_PAR).toBe(20);
  });

  it('keeps tees and cups clear of hazards, walls and each other', () => {
    for (const hole of GOLF_HOLES) {
      for (const p of [hole.tee, hole.cup]) {
        expect(p.x).toBeGreaterThanOrEqual(BALL_R + 20);
        expect(p.x).toBeLessThanOrEqual(GOLF_W - BALL_R - 20);
        expect(p.y).toBeGreaterThanOrEqual(BALL_R + 20);
        expect(p.y).toBeLessThanOrEqual(GOLF_H - BALL_R - 20);
        for (const r of [...hole.walls, ...hole.waters, ...hole.sands]) {
          const inside = p.x > r.x - 18 && p.x < r.x + r.w + 18 && p.y > r.y - 18 && p.y < r.y + r.h + 18;
          expect(inside, `${hole.name} tee/cup close to hazard`).toBe(false);
        }
      }
      expect(Math.hypot(hole.cup.x - hole.tee.x, hole.cup.y - hole.tee.y)).toBeGreaterThan(250);
    }
  });
});

describe('aim and power', () => {
  it('maps drag length to power and reverses the drag for slingshot aim', () => {
    const straight = aimFromDrag({ x: 100, y: 100 }, { x: 100, y: 200 }, 0);
    expect(straight.power).toBeCloseTo(100 / 190, 5);
    expect(straight.angle).toBeCloseTo(-Math.PI / 2, 5);
    const tiny = aimFromDrag({ x: 100, y: 100 }, { x: 101, y: 101 }, 0.75);
    expect(tiny.power).toBe(0);
    expect(tiny.angle).toBe(0.75);
    const over = aimFromDrag({ x: 100, y: 100 }, { x: -200, y: 100 }, 0);
    expect(over.power).toBe(1);
    expect(over.angle).toBeCloseTo(0, 5);
  });

  it('converts power into a bounded speed', () => {
    expect(puttSpeed(0)).toBe(70);
    expect(puttSpeed(1)).toBe(MAX_PUTT_SPEED);
    expect(puttSpeed(0.5)).toBe(MAX_PUTT_SPEED / 2);
  });
});

describe('ball physics', () => {
  it('rolls a full-power straight putt into the first cup for an ace', () => {
    const hole = GOLF_HOLES[0];
    const ball = putt(hole, aimAt(hole.tee, hole.cup), 1);
    const out = roll(hole, ball);
    expect(out.sunk).toBe(true);
  });

  it('stops on the green from friction and leaves the ball at rest', () => {
    const hole = GOLF_HOLES[0];
    const ball = makeBall(hole);
    ball.x = 150;
    ball.y = 560;
    ball.vx = 400;
    ball.vy = 0;
    const out = roll(hole, ball);
    expect(out.sunk).toBe(false);
    expect(out.water).toBe(false);
    expect(ball.vx).toBe(0);
    expect(ball.vy).toBe(0);
    const expected = (400 * 400) / (2 * 640);
    expect(ball.x - 150).toBeGreaterThan(expected * 0.9);
    expect(ball.x - 150).toBeLessThan(expected * 1.1);
  });

  it('slows dramatically in sand compared with the green', () => {
    const hole = GOLF_HOLES[0];
    const green = makeBall(hole);
    green.x = 120;
    green.y = 570;
    green.vx = 500;
    green.vy = 0;
    roll(hole, green);
    const sand = makeBall(hole);
    sand.x = 450;
    sand.y = 395;
    sand.vx = 500;
    sand.vy = 0;
    roll(hole, sand);
    const greenDistance = green.x - 120;
    const sandDistance = sand.x - 450;
    expect(sandDistance).toBeGreaterThan(40);
    expect(sandDistance).toBeLessThan(greenDistance * 0.6);
    expect(SAND_FRICTION).toBeGreaterThan(1000);
  });

  it('bounces off a folded wall with reduced speed', () => {
    const hole = GOLF_HOLES[2];
    const ball = makeBall(hole);
    ball.x = 340;
    ball.y = 100;
    ball.vx = 600;
    ball.vy = 0;
    let bounced = false;
    for (let i = 0; i < 30 && !bounced; i += 1) {
      const ev = stepBall(ball, hole, PHYSICS_DT);
      if (ev.wall) bounced = true;
    }
    expect(bounced).toBe(true);
    expect(ball.vx).toBeLessThan(0);
    expect(Math.abs(ball.vx)).toBeLessThan(600);
    expect(ball.x).toBeLessThan(360);
  });

  it('drops a ball into water when it strays into the pond', () => {
    const hole = GOLF_HOLES[1];
    const ball = makeBall(hole);
    ball.x = 300;
    ball.y = 520;
    ball.vx = 800;
    ball.vy = 0;
    let fell = false;
    for (let i = 0; i < 400 && !fell; i += 1) {
      const ev = stepBall(ball, hole, PHYSICS_DT);
      if (ev.water) fell = true;
      if (ball.vx === 0 && ball.vy === 0) break;
    }
    expect(fell).toBe(true);
    expect(ball.vx).toBe(0);
    expect(ball.vy).toBe(0);
  });

  it('keeps a ball that is too fast out of the cup (lip-out)', () => {
    const hole = GOLF_HOLES[0];
    const ball = makeBall(hole);
    ball.x = hole.cup.x - 60;
    ball.y = hole.cup.y;
    ball.vx = 1040;
    ball.vy = 0;
    let rim = false;
    let sunk = false;
    for (let i = 0; i < 200; i += 1) {
      const ev = stepBall(ball, hole, PHYSICS_DT);
      if (ev.rim) rim = true;
      if (ev.sunk) sunk = true;
      if (ball.vx === 0 && ball.vy === 0) break;
    }
    expect(rim).toBe(true);
    expect(sunk).toBe(false);
  });

  it('sinks a gentle putt that reaches the cup', () => {
    const hole = GOLF_HOLES[0];
    const ball = makeBall(hole);
    ball.x = hole.cup.x - 140;
    ball.y = hole.cup.y + 40;
    ball.lastSafeX = ball.x;
    ball.lastSafeY = ball.y;
    // Distance 145.8; needs speed under 680 at the cup and enough to reach it.
    ball.vx = 520;
    ball.vy = -520 * (40 / 140);
    const out = roll(hole, ball);
    expect(out.sunk).toBe(true);
  });

  it('never lets a ball leave the sheet', () => {
    const hole = GOLF_HOLES[0];
    const ball = makeBall(hole);
    ball.x = 500;
    ball.y = 320;
    ball.vx = -2000;
    ball.vy = 1700;
    for (let i = 0; i < 1500; i += 1) {
      stepBall(ball, hole, PHYSICS_DT);
      expect(ball.x).toBeGreaterThanOrEqual(BALL_R - 0.001);
      expect(ball.x).toBeLessThanOrEqual(GOLF_W - BALL_R + 0.001);
      expect(ball.y).toBeGreaterThanOrEqual(BALL_R - 0.001);
      expect(ball.y).toBeLessThanOrEqual(GOLF_H - BALL_R + 0.001);
    }
  });
});

describe('round scoring', () => {
  it('rewards pars, birdies and aces', () => {
    expect(holePoints(4, 4)).toBe(200);
    expect(holePoints(3, 4)).toBe(235);
    expect(holePoints(5, 4)).toBe(165);
    expect(holePoints(1, 3)).toBe(320);
    expect(holePoints(8, 3)).toBe(25);
    expect(holePoints(10, 3)).toBe(0);
  });

  it('totals a level-par round above 1000 points', () => {
    const pars = GOLF_HOLES.map((h) => h.par);
    expect(roundToPar(pars)).toBe(0);
    expect(roundPoints(pars)).toBe(1200);
    expect(roundPoints(pars)).toBeGreaterThanOrEqual(1000);
    expect(formatGolfLabel(1200, 0, 20)).toBe('1200 pts · E · 20 strokes');
    expect(formatToPar(-2)).toBe('−2');
    expect(formatToPar(3)).toBe('+3');
  });

  it('names scores against par', () => {
    expect(holeScoreName(1, 3)).toBe('Hole in one!');
    expect(holeScoreName(2, 4)).toBe('Eagle');
    expect(holeScoreName(3, 4)).toBe('Birdie');
    expect(holeScoreName(4, 4)).toBe('Par');
    expect(holeScoreName(5, 4)).toBe('Bogey');
    expect(holeScoreName(8, 4, true)).toBe('Picked up');
  });

  it('summarises a round with aces and under-par stamps', () => {
    const card = [1, 3, 3, 4, 3, 4];
    const summary = summarizeRound(card, card.map(() => false));
    expect(summary.aces).toBe(1);
    expect(summary.toPar).toBe(-2);
    expect(summary.stamp).toBe('Ace');
    expect(summary.score).toBeGreaterThan(1200);
    const level = summarizeRound([2, 3, 3, 4, 3, 5], [false, false, false, false, false, false]);
    expect(level.toPar).toBe(0);
    expect(level.stamp).toBe('Even');
  });
});

describe('solutions', () => {
  it('every hole can be completed within its par by a planned route', () => {
    const routes: Record<string, Array<{ to: { x: number; y: number }; power: number }>> = {
      'first-fold': [{ to: GOLF_HOLES[0].cup, power: 1 }],
      elbow: [
        { to: { x: 320, y: 170 }, power: 0.72 },
        { to: GOLF_HOLES[1].cup, power: 0.8 },
      ],
      hourglass: [{ to: GOLF_HOLES[2].cup, power: 1 }],
      bend: [
        { to: { x: 450, y: 545 }, power: 0.62 },
        { to: { x: 500, y: 120 }, power: 0.9 },
        { to: GOLF_HOLES[3].cup, power: 0.68 },
      ],
      'paper-pond': [{ to: GOLF_HOLES[4].cup, power: 1 }],
      'long-fold': [
        { to: { x: 150, y: 310 }, power: 0.48 },
        { to: { x: 860, y: 260 }, power: 0.95 },
        { to: { x: 890, y: 535 }, power: 0.56 },
        { to: GOLF_HOLES[5].cup, power: 0.3 },
      ],
    };

    for (const hole of GOLF_HOLES) {
      const plan = routes[hole.id];
      expect(plan, hole.id).toBeDefined();
      const ball = makeBall(hole);
      let solved = false;
      let holes = 0;
      for (const shot of plan) {
        if (holes > hole.par) break;
        holes += 1;
        ball.inSand = false;
        launchBall(ball, aimAt(ball, shot.to), shot.power);
        const out = roll(hole, ball);
        if (out.sunk) {
          solved = true;
          break;
        }
        if (out.water) break;
        // Set up the next shot from where the ball came to rest.
        ball.lastSafeX = ball.x;
        ball.lastSafeY = ball.y;
      }
      expect(solved, `${hole.name} solved in ${holes} strokes`).toBe(true);
      expect(holes, `${hole.name} within par`).toBeLessThanOrEqual(hole.par);
    }
  });
});

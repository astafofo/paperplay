import { describe, expect, it } from 'vitest';
import {
  FLIGHT_BASE_SPEED,
  FLIGHT_MAX_RAMP,
  FLIGHT_PX_PER_POINT,
  FLIGHT_SPEED_RAMP,
  FLIGHT_STAR_POINTS,
  circleHitsCircle,
  circleHitsRect,
  flightDifficulty,
  flightGapHeight,
  flightScore,
  flightSpeed,
} from './logic';

describe('flightSpeed', () => {
  it('starts at base speed and quickens linearly with distance', () => {
    expect(FLIGHT_BASE_SPEED).toBe(178);
    expect(FLIGHT_SPEED_RAMP).toBeCloseTo(0.038, 10);
    expect(flightSpeed(0)).toBe(178);
    expect(flightSpeed(1000)).toBeCloseTo(216, 6);
    expect(flightSpeed(2000)).toBeCloseTo(254, 6);
  });

  it('caps the ramp at +132 px/s', () => {
    const rampEnd = FLIGHT_MAX_RAMP / FLIGHT_SPEED_RAMP;
    expect(flightSpeed(rampEnd)).toBeCloseTo(310, 6);
    expect(flightSpeed(4200)).toBeCloseTo(310, 6);
    expect(flightSpeed(100000)).toBeCloseTo(310, 6);
    expect(flightSpeed(Infinity)).toBeCloseTo(310, 6);
  });

  it('treats negative distance as zero', () => {
    expect(flightSpeed(-500)).toBe(178);
    expect(flightSpeed(-0.001)).toBe(178);
  });

  it('is non-decreasing with distance', () => {
    let previous = flightSpeed(0);
    for (let d = 250; d <= 5000; d += 250) {
      const current = flightSpeed(d);
      expect(current).toBeGreaterThanOrEqual(previous);
      previous = current;
    }
  });
});

describe('flightDifficulty', () => {
  it('ramps from 0 to 1 across the first 4200 world pixels', () => {
    expect(flightDifficulty(0)).toBe(0);
    expect(flightDifficulty(2100)).toBe(0.5);
    expect(flightDifficulty(1050)).toBe(0.25);
    expect(flightDifficulty(4200)).toBe(1);
  });

  it('clamps outside the ramp window', () => {
    expect(flightDifficulty(-100)).toBe(0);
    expect(flightDifficulty(4201)).toBe(1);
    expect(flightDifficulty(999999)).toBe(1);
  });
});

describe('flightGapHeight', () => {
  it('narrows the corridor as difficulty rises when unclamped', () => {
    const easy = flightGapHeight(600, 1, 0);
    const mid = flightGapHeight(600, 1, 0.5);
    const hard = flightGapHeight(600, 1, 1);
    expect(easy).toBeCloseTo(222, 6);
    expect(mid).toBeCloseTo(192, 6);
    expect(hard).toBeCloseTo(162, 6);
    expect(easy).toBeGreaterThan(mid);
    expect(mid).toBeGreaterThan(hard);
  });

  it('clamps the gap between 132u and 236u', () => {
    expect(flightGapHeight(800, 1, 0)).toBeCloseTo(236, 6);
    expect(flightGapHeight(500, 1, 0)).toBeCloseTo(185, 6);
    expect(flightGapHeight(400, 1, 1)).toBeCloseTo(132, 6);
    expect(flightGapHeight(800, 0.5, 0)).toBeCloseTo(118, 6);
    expect(flightGapHeight(400, 2, 1)).toBeCloseTo(264, 6);
  });

  it('clamps difficulty inputs outside 0..1', () => {
    expect(flightGapHeight(500, 1, -3)).toBeCloseTo(flightGapHeight(500, 1, 0), 6);
    expect(flightGapHeight(500, 1, 4)).toBeCloseTo(flightGapHeight(500, 1, 1), 6);
  });
});

describe('flightScore', () => {
  it('awards one point per 16 pixels and six per star', () => {
    expect(FLIGHT_PX_PER_POINT).toBe(16);
    expect(FLIGHT_STAR_POINTS).toBe(6);
    expect(flightScore(0, 0)).toBe(0);
    expect(flightScore(15.9, 0)).toBe(0);
    expect(flightScore(16, 0)).toBe(1);
    expect(flightScore(100, 0)).toBe(6);
    expect(flightScore(100, 3)).toBe(24);
    expect(flightScore(799, 10)).toBe(49 + 60);
  });

  it('ignores negative distance and negative stars independently', () => {
    expect(flightScore(-100, 0)).toBe(0);
    expect(flightScore(-100, 2)).toBe(12);
    expect(flightScore(100, -5)).toBe(6);
    expect(flightScore(-100, -5)).toBe(0);
  });
});

describe('circleHitsRect', () => {
  // Rectangle x: 10..30, y: 10..20.
  const rect = { rx: 10, ry: 10, rw: 20, rh: 10 };

  it('detects a circle whose centre is inside the rectangle', () => {
    expect(circleHitsRect(20, 15, 1, rect.rx, rect.ry, rect.rw, rect.rh)).toBe(true);
    expect(circleHitsRect(10, 10, 0, rect.rx, rect.ry, rect.rw, rect.rh)).toBe(true);
  });

  it('accepts exact edge and corner touching as a hit', () => {
    // Centre 5px left of the left edge, radius 5.
    expect(circleHitsRect(5, 15, 5, rect.rx, rect.ry, rect.rw, rect.rh)).toBe(true);
    // Centre 4px right of the right edge.
    expect(circleHitsRect(34, 15, 4, rect.rx, rect.ry, rect.rw, rect.rh)).toBe(true);
    // Above the top edge.
    expect(circleHitsRect(20, 4, 6, rect.rx, rect.ry, rect.rw, rect.rh)).toBe(true);
    // Top-right corner (30, 20) is sqrt(50) away from (35, 25).
    expect(circleHitsRect(35, 25, Math.sqrt(50), rect.rx, rect.ry, rect.rw, rect.rh)).toBe(true);
    expect(circleHitsRect(35, 25, 7.08, rect.rx, rect.ry, rect.rw, rect.rh)).toBe(true);
  });

  it('rejects circles that stay just clear of edges and corners', () => {
    expect(circleHitsRect(4.9, 15, 5, rect.rx, rect.ry, rect.rw, rect.rh)).toBe(false);
    expect(circleHitsRect(35, 15, 4, rect.rx, rect.ry, rect.rw, rect.rh)).toBe(false);
    expect(circleHitsRect(20, 3, 6, rect.rx, rect.ry, rect.rw, rect.rh)).toBe(false);
    expect(circleHitsRect(21, 40, 6, rect.rx, rect.ry, rect.rw, rect.rh)).toBe(false);
    // Corner distance sqrt(50) ≈ 7.0711; 7.07 stays just clear.
    expect(circleHitsRect(35, 25, 7.07, rect.rx, rect.ry, rect.rw, rect.rh)).toBe(false);
  });

  it('uses the nearest edge region for circles aligned with the rectangle', () => {
    // Directly above the middle of the top edge: nearest point is (20, 10).
    expect(circleHitsRect(20, 5, 5, rect.rx, rect.ry, rect.rw, rect.rh)).toBe(true);
    expect(circleHitsRect(20, 5, 4.99, rect.rx, rect.ry, rect.rw, rect.rh)).toBe(false);
    // Directly beyond the right edge: nearest point is (30, 15).
    expect(circleHitsRect(36, 15, 6, rect.rx, rect.ry, rect.rw, rect.rh)).toBe(true);
    expect(circleHitsRect(36, 15, 5.99, rect.rx, rect.ry, rect.rw, rect.rh)).toBe(false);
  });
});

describe('circleHitsCircle', () => {
  it('hits when the centre distance is within the combined radius', () => {
    expect(circleHitsCircle(0, 0, 5, 3, 4)).toBe(true);
    expect(circleHitsCircle(0, 0, 5, 0, 0)).toBe(true);
    expect(circleHitsCircle(10, 10, 5, 11, 11)).toBe(true);
  });

  it('treats exact boundary contact as a hit and rejects just outside', () => {
    expect(circleHitsCircle(0, 0, 5, 5, 0)).toBe(true);
    expect(circleHitsCircle(0, 0, 5, 3, 4)).toBe(true);
    expect(circleHitsCircle(0, 0, 5, 3, 4.01)).toBe(false);
    expect(circleHitsCircle(0, 0, 5, 5.01, 0)).toBe(false);
    expect(circleHitsCircle(0, 0, 0, 0, 0)).toBe(true);
    expect(circleHitsCircle(0, 0, 0, 0.1, 0)).toBe(false);
  });

  it('is symmetric in the two centres', () => {
    expect(circleHitsCircle(0, 0, 5, 3, 4)).toBe(true);
    expect(circleHitsCircle(3, 4, 5, 0, 0)).toBe(true);
    expect(circleHitsCircle(-7, 2, 4, -8, 5)).toBe(true);
    expect(circleHitsCircle(-8, 5, 4, -7, 2)).toBe(true);
  });
});

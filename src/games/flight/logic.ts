export const FLIGHT_BASE_SPEED = 178;
export const FLIGHT_SPEED_RAMP = 0.038;
export const FLIGHT_MAX_RAMP = 132;
export const FLIGHT_PX_PER_POINT = 16;
export const FLIGHT_STAR_POINTS = 6;

export type FlightEntityKind = 'cloud' | 'island' | 'star';

export interface FlightEntity {
  id: number;
  kind: FlightEntityKind;
  x: number;
  w: number;
  h: number;
  /** Cloud gates: vertical edges of the safe corridor. */
  gapTop?: number;
  gapBottom?: number;
  /** Island: centre y. Star: centre y. */
  y?: number;
  phase: number;
  collected?: boolean;
}

/** Forward speed in world pixels per second, quickening with distance. */
export function flightSpeed(distW: number): number {
  return FLIGHT_BASE_SPEED + Math.min(Math.max(distW, 0) * FLIGHT_SPEED_RAMP, FLIGHT_MAX_RAMP);
}

/** 0 → 1 difficulty ramp over the first 4200 world pixels. */
export function flightDifficulty(distW: number): number {
  return Math.max(0, Math.min(1, distW / 4200));
}

/** Height of the safe corridor in a cloud gate. */
export function flightGapHeight(H: number, u: number, difficulty: number): number {
  const d = Math.max(0, Math.min(1, difficulty));
  const base = H * (0.37 - 0.1 * d);
  return Math.max(132 * u, Math.min(236 * u, base));
}

export function flightScore(distW: number, stars: number): number {
  return Math.floor(Math.max(0, distW) / FLIGHT_PX_PER_POINT) + Math.max(0, stars) * FLIGHT_STAR_POINTS;
}

export function circleHitsRect(
  cx: number,
  cy: number,
  radius: number,
  rx: number,
  ry: number,
  rw: number,
  rh: number,
): boolean {
  const nearestX = Math.max(rx, Math.min(cx, rx + rw));
  const nearestY = Math.max(ry, Math.min(cy, ry + rh));
  const dx = cx - nearestX;
  const dy = cy - nearestY;
  return dx * dx + dy * dy <= radius * radius;
}

export function circleHitsCircle(ax: number, ay: number, ar: number, bx: number, by: number): boolean {
  const dx = ax - bx;
  const dy = ay - by;
  return dx * dx + dy * dy <= ar * ar;
}

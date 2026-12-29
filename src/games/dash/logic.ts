export const DASH_GRAVITY = 2400;
export const DASH_JUMP = 830;
export const DASH_DOUBLE_JUMP = 750;
export const DASH_TUCK_TIME = 0.62;
/** World pixels per metre. */
export const DASH_PX_PER_METRE = 60;

export type DashObstacleKind = 'rock' | 'stump' | 'crate' | 'banner' | 'crane';

export interface DashObstacle {
  id: number;
  kind: DashObstacleKind;
  /** Left edge in CSS pixels. */
  x: number;
  w: number;
  /** Ground obstacles: height. Banner: clearance under its hem. Crane: drawn size. */
  h: number;
  /** Cranes only: centre height above the ground line, in CSS pixels. */
  heightAbove?: number;
  phase: number;
  collected?: boolean;
}

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

export function metresFromWorld(distW: number): number {
  return Math.max(0, Math.floor(distW / DASH_PX_PER_METRE));
}

/** Horizontal world speed (px/s) — quickens with distance up to double pace. */
export function dashSpeedWorld(metres: number): number {
  return 330 + Math.min(Math.max(metres, 0) * 0.9, 330);
}

export function scoreDashRun(metres: number, cranes: number): number {
  return Math.max(0, Math.floor(metres + cranes * 5));
}

export function boxesOverlap(a: Box, b: Box): boolean {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

/** Fox hitbox. `foxY` is the height of the feet above the ground line. */
export function foxBox(px: number, groundY: number, foxY: number, u: number, tucking: boolean): Box {
  const h = (tucking ? 27 : 50) * u;
  const w = (tucking ? 46 : 38) * u;
  return { x: px - w / 2, y: groundY - foxY - h, w, h };
}

/** Collision box for any hazard (cranes are handled separately as pickups). */
export function obstacleBox(ob: DashObstacle, groundY: number): Box {
  if (ob.kind === 'banner') {
    return { x: ob.x, y: 0, w: ob.w, h: Math.max(0, groundY - ob.h) };
  }
  return { x: ob.x, y: groundY - ob.h, w: ob.w, h: ob.h };
}

/** Peak height of a full jump at scale u, in CSS pixels. */
export function jumpApex(u: number, doubleJump = false): number {
  const v = (doubleJump ? DASH_DOUBLE_JUMP : DASH_JUMP) * u;
  return (v * v) / (2 * DASH_GRAVITY * u);
}

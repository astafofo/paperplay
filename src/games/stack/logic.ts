export type StackPieceKind = 'parcel' | 'book' | 'envelope' | 'box' | 'postcard';

export interface StackPieceDef {
  kind: StackPieceKind;
  label: string;
  /** World units (Matter.js pixels). */
  w: number;
  h: number;
  density: number;
  basePoints: number;
}

export const STACK_PIECES: Record<StackPieceKind, StackPieceDef> = {
  parcel: { kind: 'parcel', label: 'Wrapped parcel', w: 104, h: 46, density: 0.0011, basePoints: 10 },
  book: { kind: 'book', label: 'Ledger book', w: 122, h: 28, density: 0.0015, basePoints: 12 },
  envelope: { kind: 'envelope', label: 'Manila envelope', w: 90, h: 20, density: 0.0007, basePoints: 8 },
  box: { kind: 'box', label: 'Hat box', w: 76, h: 58, density: 0.0013, basePoints: 14 },
  postcard: { kind: 'postcard', label: 'Postcard stack', w: 112, h: 16, density: 0.0006, basePoints: 7 },
};

export const STACK_ORDER: StackPieceKind[] = ['parcel', 'book', 'envelope', 'box', 'postcard'];

/** Picks the next piece; early drops favour forgiving, wide parcels. */
export function pickPiece(landed: number, random: number): StackPieceKind {
  const r = Math.abs(random) % 1;
  if (landed === 0) return r < 0.6 ? 'parcel' : 'book';
  if (landed === 1) return r < 0.45 ? 'book' : r < 0.85 ? 'envelope' : 'parcel';
  const index = Math.floor(r * STACK_ORDER.length) % STACK_ORDER.length;
  return STACK_ORDER[index];
}

/** Horizontal sway added to the crane's controlled position, in world units. */
export function swayAmplitude(landed: number): number {
  return Math.min(10 + landed * 1.9, 44);
}

/** Seconds per sway cycle eases shorter as the tower climbs. */
export function swayPeriod(landed: number): number {
  return Math.max(1.7, 2.6 - landed * 0.045);
}

/** Points for a landed piece: base + a little height reward + a clean-centre bonus. */
export function stackPoints(piece: StackPieceDef, landedBefore: number, centreOffset: number): number {
  const clean = Math.abs(centreOffset) <= 14;
  return piece.basePoints + landedBefore * 2 + (clean ? 8 : 0);
}

export function isCleanLanding(centreOffset: number): boolean {
  return Math.abs(centreOffset) <= 14;
}

/** Formats the stored score label for the shell and folio. */
export function formatStackLabel(score: number, height: number): string {
  return `${score} ${score === 1 ? 'pt' : 'pts'} · ${height} ${height === 1 ? 'piece' : 'pieces'}`;
}

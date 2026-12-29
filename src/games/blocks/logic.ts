export const BOARD_SIZE = 8;
export const TRAY_SIZE = 3;
export const PIECE_COLORS = 6;

/** 0 = empty; 1..6 = paper colour index. */
export type Board = number[][];
export type Coord = readonly [number, number];

export interface ShapeDef {
  id: string;
  cells: Coord[];
  weight: number;
}

export interface TrayPiece {
  key: string;
  shapeId: string;
  cells: Array<[number, number]>;
  rows: number;
  cols: number;
  color: number;
}

export interface PlacementResult {
  board: Board;
  fullRows: number[];
  fullCols: number[];
  lines: number;
  clearedCells: number;
}

export const SHAPES: ShapeDef[] = [
  { id: 'dot', cells: [[0, 0]], weight: 1.6 },
  { id: 'duo-h', cells: [[0, 0], [0, 1]], weight: 3 },
  { id: 'duo-v', cells: [[0, 0], [1, 0]], weight: 3 },
  { id: 'tri-h', cells: [[0, 0], [0, 1], [0, 2]], weight: 3 },
  { id: 'tri-v', cells: [[0, 0], [1, 0], [2, 0]], weight: 3 },
  { id: 'corner-a', cells: [[0, 0], [1, 0], [1, 1]], weight: 2.2 },
  { id: 'corner-b', cells: [[0, 1], [1, 0], [1, 1]], weight: 2.2 },
  { id: 'corner-c', cells: [[0, 0], [0, 1], [1, 0]], weight: 2.2 },
  { id: 'corner-d', cells: [[0, 0], [0, 1], [1, 1]], weight: 2.2 },
  { id: 'square', cells: [[0, 0], [0, 1], [1, 0], [1, 1]], weight: 2 },
  { id: 'bar-h', cells: [[0, 0], [0, 1], [0, 2], [0, 3]], weight: 1.4 },
  { id: 'bar-v', cells: [[0, 0], [1, 0], [2, 0], [3, 0]], weight: 1.4 },
  { id: 'ell-a', cells: [[0, 0], [1, 0], [2, 0], [2, 1]], weight: 1 },
  { id: 'ell-b', cells: [[0, 0], [0, 1], [0, 2], [1, 0]], weight: 1 },
  { id: 'ell-c', cells: [[0, 0], [0, 1], [1, 1], [2, 1]], weight: 1 },
  { id: 'ell-d', cells: [[0, 2], [1, 0], [1, 1], [1, 2]], weight: 1 },
  { id: 'jay-a', cells: [[0, 1], [1, 1], [2, 0], [2, 1]], weight: 1 },
  { id: 'jay-b', cells: [[0, 0], [0, 1], [0, 2], [1, 2]], weight: 1 },
  { id: 'jay-c', cells: [[0, 0], [1, 0], [2, 0], [2, 1]], weight: 1 },
  { id: 'jay-d', cells: [[0, 0], [1, 0], [1, 1], [1, 2]], weight: 1 },
  { id: 'ess-a', cells: [[0, 1], [0, 2], [1, 0], [1, 1]], weight: 1 },
  { id: 'ess-b', cells: [[0, 0], [1, 0], [1, 1], [2, 1]], weight: 1 },
  { id: 'zee-a', cells: [[0, 0], [0, 1], [1, 1], [1, 2]], weight: 1 },
  { id: 'zee-b', cells: [[0, 1], [1, 0], [1, 1], [2, 0]], weight: 1 },
  { id: 'tee-a', cells: [[0, 0], [0, 1], [0, 2], [1, 1]], weight: 1 },
  { id: 'tee-b', cells: [[0, 1], [1, 0], [1, 1], [1, 2]], weight: 1 },
  { id: 'tee-c', cells: [[0, 0], [1, 0], [1, 1], [2, 0]], weight: 1 },
  { id: 'tee-d', cells: [[0, 0], [0, 1], [0, 2], [1, 0]], weight: 0.8 },
  { id: 'slab', cells: [[0, 0], [0, 1], [0, 2], [1, 0], [1, 1], [1, 2]], weight: 0.6 },
];

const SHAPE_BY_ID: Record<string, ShapeDef> = Object.fromEntries(SHAPES.map((s) => [s.id, s]));

export function emptyBoard(): Board {
  return Array.from({ length: BOARD_SIZE }, () => Array.from({ length: BOARD_SIZE }, () => 0));
}

export function cloneBoard(board: Board): Board {
  return board.map((row) => [...row]);
}

export function normalizeCells(cells: readonly Coord[]): { cells: Array<[number, number]>; rows: number; cols: number } {
  const minR = Math.min(...cells.map((c) => c[0]));
  const minC = Math.min(...cells.map((c) => c[1]));
  const shifted = cells.map(([r, c]) => [r - minR, c - minC] as [number, number]);
  const rows = Math.max(...shifted.map((c) => c[0])) + 1;
  const cols = Math.max(...shifted.map((c) => c[1])) + 1;
  shifted.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  return { cells: shifted, rows, cols };
}

export function makeTrayPiece(shapeId: string, color: number, key: string): TrayPiece {
  const shape = SHAPE_BY_ID[shapeId] ?? SHAPES[0];
  const norm = normalizeCells(shape.cells);
  return { key, shapeId: shape.id, cells: norm.cells, rows: norm.rows, cols: norm.cols, color };
}

let pieceCounter = 0;

function pickShape(rng: () => number): ShapeDef {
  const total = SHAPES.reduce((sum, shape) => sum + shape.weight, 0);
  let roll = rng() * total;
  for (const shape of SHAPES) {
    roll -= shape.weight;
    if (roll <= 0) return shape;
  }
  return SHAPES[0];
}

/** Three fresh cut-paper pieces, weighted towards smaller shapes. */
export function createTray(rng: () => number = Math.random): TrayPiece[] {
  const tray: TrayPiece[] = [];
  for (let i = 0; i < TRAY_SIZE; i += 1) {
    const shape = pickShape(rng);
    const color = 1 + Math.floor(rng() * PIECE_COLORS);
    pieceCounter += 1;
    tray.push(makeTrayPiece(shape.id, color, `${shape.id}-${color}-${pieceCounter}`));
  }
  return tray;
}

export function absCells(piece: TrayPiece, row: number, col: number): Array<[number, number]> {
  return piece.cells.map(([r, c]) => [row + r, col + c] as [number, number]);
}

export function canPlace(board: Board, piece: TrayPiece, row: number, col: number): boolean {
  if (row < 0 || col < 0 || row + piece.rows > BOARD_SIZE || col + piece.cols > BOARD_SIZE) return false;
  for (const [r, c] of piece.cells) {
    if (board[row + r][col + c] !== 0) return false;
  }
  return true;
}

function isFullRow(board: Board, row: number): boolean {
  for (let c = 0; c < BOARD_SIZE; c += 1) if (board[row][c] === 0) return false;
  return true;
}

function isFullCol(board: Board, col: number): boolean {
  for (let r = 0; r < BOARD_SIZE; r += 1) if (board[r][col] === 0) return false;
  return true;
}

/** Places a piece and sweeps any completed rows and columns (computed together). */
export function placePiece(board: Board, piece: TrayPiece, row: number, col: number): PlacementResult {
  const next = cloneBoard(board);
  for (const [r, c] of absCells(piece, row, col)) {
    next[r][c] = piece.color;
  }
  const fullRows: number[] = [];
  const fullCols: number[] = [];
  for (let r = 0; r < BOARD_SIZE; r += 1) if (isFullRow(next, r)) fullRows.push(r);
  for (let c = 0; c < BOARD_SIZE; c += 1) if (isFullCol(next, c)) fullCols.push(c);
  for (const r of fullRows) {
    for (let c = 0; c < BOARD_SIZE; c += 1) next[r][c] = 0;
  }
  for (const c of fullCols) {
    for (let r = 0; r < BOARD_SIZE; r += 1) next[r][c] = 0;
  }
  const clearedCells = fullRows.length * BOARD_SIZE + fullCols.length * BOARD_SIZE - fullRows.length * fullCols.length;
  return {
    board: next,
    fullRows,
    fullCols,
    lines: fullRows.length + fullCols.length,
    clearedCells: Math.max(clearedCells, 0),
  };
}

/** First valid anchor (row-major) for a piece, or null when it does not fit anywhere. */
export function findAnyPlacement(board: Board, piece: TrayPiece): { row: number; col: number } | null {
  const maxRow = BOARD_SIZE - piece.rows;
  const maxCol = BOARD_SIZE - piece.cols;
  for (let r = 0; r <= maxRow; r += 1) {
    for (let c = 0; c <= maxCol; c += 1) {
      if (canPlace(board, piece, r, c)) return { row: r, col: c };
    }
  }
  return null;
}

export function trayHasMove(board: Board, tray: Array<TrayPiece | null>): boolean {
  return tray.some((piece) => piece !== null && findAnyPlacement(board, piece) !== null);
}

/** Rows/cols that would be completed if this piece were laid at (row, col). */
export function previewLines(
  board: Board,
  piece: TrayPiece,
  row: number,
  col: number,
): { rows: number[]; cols: number[]; cells: Array<[number, number]> } {
  const next = cloneBoard(board);
  const added = absCells(piece, row, col);
  for (const [r, c] of added) next[r][c] = piece.color;
  const rows: number[] = [];
  const cols: number[] = [];
  for (let r = 0; r < BOARD_SIZE; r += 1) if (isFullRow(next, r)) rows.push(r);
  for (let c = 0; c < BOARD_SIZE; c += 1) if (isFullCol(next, c)) cols.push(c);
  return { rows, cols, cells: added };
}

/**
 * Points for a placement. Placed cells score one each; completed lines pay more
 * the more arrive together, and back-to-back clearing placements build a streak.
 */
export function scorePlacement(cellCount: number, lines: number, streakBefore: number): number {
  if (lines <= 0) return cellCount;
  const lineBase = lines === 1 ? 30 : lines === 2 ? 80 : lines === 3 ? 160 : lines * 60;
  const multiplier = 1 + Math.min(streakBefore, 4) * 0.25;
  return cellCount + Math.round(lineBase * multiplier);
}

/** True when every cell on the sheet is occupied. */
export function boardIsFull(board: Board): boolean {
  return board.every((row) => row.every((cell) => cell !== 0));
}

import { describe, expect, it } from 'vitest';
import {
  BOARD_SIZE,
  PIECE_COLORS,
  SHAPES,
  TRAY_SIZE,
  absCells,
  boardIsFull,
  canPlace,
  cloneBoard,
  createTray,
  emptyBoard,
  findAnyPlacement,
  makeTrayPiece,
  normalizeCells,
  placePiece,
  previewLines,
  scorePlacement,
  trayHasMove,
  type Board,
  type Coord,
} from './logic';
import { mulberry32 } from '../types';

function cellsConnected(cells: readonly Coord[]): boolean {
  if (cells.length === 0) return false;
  const key = (r: number, c: number) => `${r},${c}`;
  const remaining = new Set(cells.map(([r, c]) => key(r, c)));
  if (remaining.size !== cells.length) return false;
  const queue: Array<[number, number]> = [[cells[0][0], cells[0][1]]];
  remaining.delete(key(cells[0][0], cells[0][1]));
  while (queue.length > 0) {
    const [r, c] = queue.shift()!;
    for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const neighbor: [number, number] = [r + dr, c + dc];
      const k = key(neighbor[0], neighbor[1]);
      if (remaining.delete(k)) queue.push(neighbor);
    }
  }
  return remaining.size === 0;
}

function setCells(board: Board, cells: Array<[number, number]>, value: number): void {
  for (const [r, c] of cells) board[r][c] = value;
}

describe('board helpers', () => {
  it('creates independent empty 8×8 boards', () => {
    expect(BOARD_SIZE).toBe(8);
    expect(TRAY_SIZE).toBe(3);
    const a = emptyBoard();
    expect(a).toHaveLength(8);
    expect(a.every((row) => row.length === 8 && row.every((v) => v === 0))).toBe(true);
    a[0][0] = 5;
    expect(a[1][0]).toBe(0);
    const b = emptyBoard();
    expect(b[0][0]).toBe(0);
    expect(a[0]).not.toBe(b[0]);
  });

  it('clones boards without sharing rows', () => {
    const board = emptyBoard();
    board[3][4] = 2;
    const copy = cloneBoard(board);
    expect(copy).toEqual(board);
    expect(copy).not.toBe(board);
    expect(copy[3]).not.toBe(board[3]);
    copy[3][4] = 0;
    expect(board[3][4]).toBe(2);
  });

  it('reports full boards only when every cell is occupied', () => {
    const board = emptyBoard();
    expect(boardIsFull(board)).toBe(false);
    for (let r = 0; r < BOARD_SIZE; r += 1) {
      for (let c = 0; c < BOARD_SIZE; c += 1) board[r][c] = 1 + ((r + c) % PIECE_COLORS);
    }
    expect(boardIsFull(board)).toBe(true);
    board[7][7] = 0;
    expect(boardIsFull(board)).toBe(false);
  });
});

describe('shape catalogue and normalization', () => {
  it('defines unique, connected polyomino shapes with positive weights', () => {
    expect(SHAPES.length).toBe(29);
    expect(new Set(SHAPES.map((s) => s.id)).size).toBe(SHAPES.length);
    for (const shape of SHAPES) {
      expect(shape.weight).toBeGreaterThan(0);
      expect(shape.cells.length).toBeGreaterThan(0);
      const unique = new Set(shape.cells.map(([r, c]) => `${r},${c}`));
      expect(unique.size).toBe(shape.cells.length);
      expect(shape.cells.every(([r, c]) => Number.isInteger(r) && Number.isInteger(c) && r >= 0 && c >= 0)).toBe(true);
      expect(cellsConnected(shape.cells)).toBe(true);
    }
  });

  it('has the expected size for each shape family', () => {
    const byId = new Map(SHAPES.map((s) => [s.id, s]));
    expect(byId.get('dot')!.cells).toEqual([[0, 0]]);
    expect(byId.get('duo-h')!.cells).toEqual([[0, 0], [0, 1]]);
    expect(byId.get('tri-v')!.cells).toEqual([[0, 0], [1, 0], [2, 0]]);
    expect(byId.get('square')!.cells).toHaveLength(4);
    expect(byId.get('bar-h')!.cells).toHaveLength(4);
    expect(byId.get('slab')!.cells).toHaveLength(6);
    const weights = new Set(SHAPES.map((s) => s.weight));
    expect(weights.size).toBeGreaterThan(3);
  });

  it('normalizes cells to the top-left, sorted row-major', () => {
    const norm = normalizeCells([[2, 3], [1, 3], [2, 1]]);
    expect(norm.rows).toBe(2);
    expect(norm.cols).toBe(3);
    expect(norm.cells).toEqual([[0, 2], [1, 0], [1, 2]]);
    const fromNegative = normalizeCells([[-2, -1], [-1, -1]]);
    expect(fromNegative.cells).toEqual([[0, 0], [1, 0]]);
    expect(fromNegative.rows).toBe(2);
    expect(fromNegative.cols).toBe(1);
  });

  it('makes tray pieces with normalized geometry, colour and key', () => {
    const piece = makeTrayPiece('ell-d', 4, 'piece-key');
    expect(piece).toEqual({
      key: 'piece-key',
      shapeId: 'ell-d',
      cells: [[0, 2], [1, 0], [1, 1], [1, 2]],
      rows: 2,
      cols: 3,
      color: 4,
    });
  });

  it('falls back to the single dot for an unknown shape id', () => {
    const piece = makeTrayPiece('does-not-exist', 2, 'fallback');
    expect(piece.shapeId).toBe('dot');
    expect(piece.cells).toEqual([[0, 0]]);
    expect(piece.rows).toBe(1);
    expect(piece.cols).toBe(1);
    expect(piece.key).toBe('fallback');
  });

  it('offsets piece cells to an absolute anchor', () => {
    const piece = makeTrayPiece('duo-h', 1, 'duo');
    expect(absCells(piece, 2, 3)).toEqual([[2, 3], [2, 4]]);
  });

  it('creates three deterministic tray pieces for a constant RNG', () => {
    const tray = createTray(() => 0);
    expect(tray).toHaveLength(TRAY_SIZE);
    expect(tray.map((p) => p.shapeId)).toEqual(['dot', 'dot', 'dot']);
    expect(tray.map((p) => p.color)).toEqual([1, 1, 1]);
    expect(new Set(tray.map((p) => p.key)).size).toBe(3);

    const top = createTray(() => 0.999999);
    expect(top.map((p) => p.shapeId)).toEqual(['slab', 'slab', 'slab']);
    expect(top.map((p) => p.color)).toEqual([6, 6, 6]);
    expect(top.every((p) => p.cells.length === 6 && p.rows === 2 && p.cols === 3)).toBe(true);
  });

  it('creates valid pieces with a seeded RNG and fresh keys each call', () => {
    const a = createTray(mulberry32(2024));
    const b = createTray(mulberry32(2024));
    expect(a.map((p) => [p.shapeId, p.color])).toEqual(b.map((p) => [p.shapeId, p.color]));
    const shapeIds = new Set(SHAPES.map((s) => s.id));
    for (const piece of [...a, ...b]) {
      expect(shapeIds.has(piece.shapeId)).toBe(true);
      expect(piece.color).toBeGreaterThanOrEqual(1);
      expect(piece.color).toBeLessThanOrEqual(PIECE_COLORS);
      expect(piece.cells.length).toBeGreaterThan(0);
      expect(piece.rows).toBeGreaterThanOrEqual(1);
      expect(piece.cols).toBeGreaterThanOrEqual(1);
    }
    expect(new Set([...a, ...b].map((p) => p.key)).size).toBe(6);
  });
});

describe('canPlace', () => {
  const dot = makeTrayPiece('dot', 1, 'dot');
  const barH = makeTrayPiece('bar-h', 1, 'bar-h');
  const square = makeTrayPiece('square', 1, 'square');

  it('accepts in-bounds anchors including exact edge fits', () => {
    const board = emptyBoard();
    expect(canPlace(board, barH, 7, 4)).toBe(true);
    expect(canPlace(board, dot, 7, 7)).toBe(true);
    expect(canPlace(board, square, 6, 6)).toBe(true);
    expect(canPlace(board, dot, 0, 0)).toBe(true);
  });

  it('rejects anchors that hang off any edge', () => {
    const board = emptyBoard();
    expect(canPlace(board, barH, 7, 5)).toBe(false);
    expect(canPlace(board, barH, 8, 0)).toBe(false);
    expect(canPlace(board, dot, -1, 0)).toBe(false);
    expect(canPlace(board, dot, 0, -1)).toBe(false);
    expect(canPlace(board, dot, 8, 0)).toBe(false);
    expect(canPlace(board, dot, 0, 8)).toBe(false);
    expect(canPlace(board, square, 7, 0)).toBe(false);
    expect(canPlace(board, square, 0, 7)).toBe(false);
  });

  it('rejects overlap with any occupied cell without mutating the board', () => {
    const board = emptyBoard();
    board[2][2] = 3;
    expect(canPlace(board, dot, 2, 2)).toBe(false);
    expect(canPlace(board, square, 1, 1)).toBe(false);
    expect(canPlace(board, square, 0, 0)).toBe(true);
    expect(board[1][1]).toBe(0);
    expect(board[2][2]).toBe(3);
  });
});

describe('findAnyPlacement and trayHasMove', () => {
  const dot = makeTrayPiece('dot', 1, 'dot');
  const duoH = makeTrayPiece('duo-h', 1, 'duo-h');

  it('finds the first row-major free anchor', () => {
    const board = emptyBoard();
    expect(findAnyPlacement(board, duoH)).toEqual({ row: 0, col: 0 });
    board[0][0] = 1;
    expect(findAnyPlacement(board, dot)).toEqual({ row: 0, col: 1 });
    expect(findAnyPlacement(board, makeTrayPiece('bar-h', 1, 'bar'))).toEqual({ row: 0, col: 1 });
  });

  it('returns the only remaining hole for a single-cell piece', () => {
    const board = emptyBoard();
    for (let r = 0; r < BOARD_SIZE; r += 1) {
      for (let c = 0; c < BOARD_SIZE; c += 1) board[r][c] = 1;
    }
    board[5][5] = 0;
    expect(findAnyPlacement(board, dot)).toEqual({ row: 5, col: 5 });
    expect(findAnyPlacement(board, duoH)).toBeNull();
  });

  it('reports whether any remaining tray piece fits', () => {
    const board = emptyBoard();
    expect(trayHasMove(board, [])).toBe(false);
    expect(trayHasMove(board, [null, null, null])).toBe(false);
    expect(trayHasMove(board, [null, dot, null])).toBe(true);

    for (let r = 0; r < BOARD_SIZE; r += 1) {
      for (let c = 0; c < BOARD_SIZE; c += 1) board[r][c] = 1;
    }
    board[7][7] = 0;
    expect(trayHasMove(board, [duoH, null, null])).toBe(false);
    expect(trayHasMove(board, [null, duoH, null])).toBe(false);
    expect(trayHasMove(board, [null, duoH, dot])).toBe(true);
  });
});

describe('placePiece', () => {
  it('places a piece without clearing anything', () => {
    const board = emptyBoard();
    const piece = makeTrayPiece('duo-h', 5, 'duo');
    const result = placePiece(board, piece, 7, 4);
    expect(result.fullRows).toEqual([]);
    expect(result.fullCols).toEqual([]);
    expect(result.lines).toBe(0);
    expect(result.clearedCells).toBe(0);
    expect(result.board[7][4]).toBe(5);
    expect(result.board[7][5]).toBe(5);
    expect(board[7][4]).toBe(0);
    expect(result.board).not.toBe(board);
  });

  it('clears a completed column while leaving other cells intact', () => {
    const board = emptyBoard();
    for (let r = 0; r < BOARD_SIZE - 1; r += 1) board[r][7] = 2;
    board[0][0] = 4;
    const result = placePiece(board, makeTrayPiece('dot', 3, 'dot'), 7, 7);
    expect(result.fullRows).toEqual([]);
    expect(result.fullCols).toEqual([7]);
    expect(result.lines).toBe(1);
    expect(result.clearedCells).toBe(8);
    for (let r = 0; r < BOARD_SIZE; r += 1) expect(result.board[r][7]).toBe(0);
    expect(result.board[0][0]).toBe(4);
  });

  it('clears a row and a column completed together, counting the overlap once', () => {
    const board = emptyBoard();
    for (let c = 1; c < BOARD_SIZE; c += 1) board[0][c] = 1;
    for (let r = 1; r < BOARD_SIZE; r += 1) board[r][0] = 2;
    const result = placePiece(board, makeTrayPiece('dot', 3, 'dot'), 0, 0);
    expect(result.fullRows).toEqual([0]);
    expect(result.fullCols).toEqual([0]);
    expect(result.lines).toBe(2);
    expect(result.clearedCells).toBe(15);
    expect(result.board.every((row) => row.every((v) => v === 0))).toBe(true);
    // Original board is untouched.
    expect(board[0][0]).toBe(0);
    expect(board[0][1]).toBe(1);
    expect(board[3][0]).toBe(2);
  });

  it('clears multiple rows and a column in one placement', () => {
    const board = emptyBoard();
    setCells(board, Array.from({ length: 7 }, (_, i) => [0, i + 1] as [number, number]), 1);
    setCells(board, Array.from({ length: 7 }, (_, i) => [1, i + 1] as [number, number]), 2);
    setCells(board, Array.from({ length: 6 }, (_, i) => [i + 2, 0] as [number, number]), 4);
    board[3][2] = 5;
    const result = placePiece(board, makeTrayPiece('duo-v', 6, 'duo-v'), 0, 0);
    expect(result.fullRows).toEqual([0, 1]);
    expect(result.fullCols).toEqual([0]);
    expect(result.lines).toBe(3);
    expect(result.clearedCells).toBe(22);
    for (let c = 0; c < BOARD_SIZE; c += 1) {
      expect(result.board[0][c]).toBe(0);
      expect(result.board[1][c]).toBe(0);
    }
    for (let r = 0; r < BOARD_SIZE; r += 1) expect(result.board[r][0]).toBe(0);
    expect(result.board[3][2]).toBe(5);
    expect(result.board[4][1]).toBe(0);
  });

  it('places a colour over every cell of a multi-cell piece', () => {
    const board = emptyBoard();
    const result = placePiece(board, makeTrayPiece('square', 2, 'sq'), 3, 3);
    expect(result.board[3][3]).toBe(2);
    expect(result.board[3][4]).toBe(2);
    expect(result.board[4][3]).toBe(2);
    expect(result.board[4][4]).toBe(2);
    expect(result.lines).toBe(0);
  });
});

describe('previewLines', () => {
  const dot = makeTrayPiece('dot', 1, 'dot');

  it('previews both a row and column completion without changing the board', () => {
    const board = emptyBoard();
    for (let c = 1; c < BOARD_SIZE; c += 1) board[0][c] = 1;
    for (let r = 1; r < BOARD_SIZE; r += 1) board[r][0] = 2;
    const preview = previewLines(board, dot, 0, 0);
    expect(preview.rows).toEqual([0]);
    expect(preview.cols).toEqual([0]);
    expect(preview.cells).toEqual([[0, 0]]);
    expect(board[0][0]).toBe(0);
  });

  it('reports added cells for a multi-cell piece and finds no lines on an open board', () => {
    const board = emptyBoard();
    for (let c = 0; c < 6; c += 1) board[0][c] = 1;
    const piece = makeTrayPiece('duo-h', 2, 'duo');
    const preview = previewLines(board, piece, 0, 6);
    expect(preview.cells).toEqual([[0, 6], [0, 7]]);
    expect(preview.rows).toEqual([0]);
    expect(preview.cols).toEqual([]);
    expect(previewLines(emptyBoard(), piece, 4, 4)).toEqual({
      rows: [],
      cols: [],
      cells: [[4, 4], [4, 5]],
    });
  });

  it('previews a column-only completion', () => {
    const board = emptyBoard();
    for (let r = 0; r < BOARD_SIZE - 1; r += 1) board[r][3] = 2;
    board[2][0] = 1;
    const preview = previewLines(board, dot, 7, 3);
    expect(preview.rows).toEqual([]);
    expect(preview.cols).toEqual([3]);
    expect(board[7][3]).toBe(0);
  });
});

describe('scorePlacement', () => {
  it('scores only placed cells when no line is cleared', () => {
    expect(scorePlacement(4, 0, 0)).toBe(4);
    expect(scorePlacement(6, 0, 4)).toBe(6);
    expect(scorePlacement(0, -1, 4)).toBe(0);
    expect(scorePlacement(4, -2, 0)).toBe(4);
  });

  it('pays the line base for one, two, three and multi-line clears', () => {
    expect(scorePlacement(4, 1, 0)).toBe(34);
    expect(scorePlacement(4, 2, 0)).toBe(84);
    expect(scorePlacement(4, 3, 0)).toBe(164);
    expect(scorePlacement(4, 4, 0)).toBe(244);
    expect(scorePlacement(4, 5, 0)).toBe(304);
    expect(scorePlacement(0, 1, 0)).toBe(30);
  });

  it('adds a 25% streak bonus per prior clear, capped at four', () => {
    expect(scorePlacement(4, 1, 1)).toBe(42);
    expect(scorePlacement(4, 1, 2)).toBe(49);
    expect(scorePlacement(4, 1, 3)).toBe(57);
    expect(scorePlacement(4, 1, 4)).toBe(64);
    expect(scorePlacement(4, 1, 9)).toBe(64);
    expect(scorePlacement(4, 2, 4)).toBe(164);
    expect(scorePlacement(4, 3, 1)).toBe(204);
  });
});

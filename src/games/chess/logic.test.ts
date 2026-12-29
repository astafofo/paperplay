import { describe, expect, it } from 'vitest';
import { Chess } from 'chess.js';
import {
  boardFromFen,
  chessStatus,
  chooseAiMove,
  describeOutcome,
  evaluateFen,
  indexToSquare,
  squareToIndex,
} from './logic';

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const steadyRandom = () => 0.99;

describe('board helpers', () => {
  it('maps squares to indices and back', () => {
    expect(indexToSquare(0)).toBe('a8');
    expect(indexToSquare(63)).toBe('h1');
    expect(indexToSquare(4)).toBe('e8');
    expect(squareToIndex('e4')).toBe(36);
    for (let i = 0; i < 64; i += 1) {
      expect(squareToIndex(indexToSquare(i))).toBe(i);
    }
  });

  it('parses the starting FEN into 64 cells', () => {
    const cells = boardFromFen(START);
    expect(cells).toHaveLength(64);
    expect(cells[0]).toEqual({ square: 'a8', type: 'r', color: 'b' });
    expect(cells[4]).toEqual({ square: 'e8', type: 'k', color: 'b' });
    expect(cells[60]).toEqual({ square: 'e1', type: 'k', color: 'w' });
    expect(cells[59]).toEqual({ square: 'd1', type: 'q', color: 'w' });
    expect(cells[36]).toBeNull();
  });

  it('evaluates the symmetric start position evenly', () => {
    expect(evaluateFen(START)).toBe(0);
  });
});

describe('status detection', () => {
  it('reports checkmate and the winner', () => {
    const status = chessStatus('7k/6Q1/6K1/8/8/8/8/8 b - - 0 1');
    expect(status.over).toBe(true);
    expect(status.kind).toBe('checkmate');
    expect(status.winner).toBe('w');
    expect(status.inCheck).toBe(true);
  });

  it('reports stalemate as a draw', () => {
    const status = chessStatus('7k/5Q2/6K1/8/8/8/8/8 b - - 0 1');
    expect(status.over).toBe(true);
    expect(status.kind).toBe('stalemate');
    expect(status.winner).toBeNull();
  });

  it('keeps the opening position ongoing', () => {
    const status = chessStatus(START);
    expect(status.over).toBe(false);
    expect(status.turn).toBe('w');
  });
});

describe('chooseAiMove', () => {
  it('returns a legal move for every level from the opening', () => {
    for (const level of ['gentle', 'steady', 'sharp'] as const) {
      const move = chooseAiMove(START, level, () => 0.5);
      expect(move).not.toBeNull();
      const chess = new Chess(START);
      expect(() => chess.move({ from: move!.from, to: move!.to, promotion: move!.promotion })).not.toThrow();
    }
  });

  it('takes a free queen', () => {
    const fen = '4k3/8/8/3q4/4P3/8/8/4K3 w - - 0 1';
    for (const level of ['steady', 'sharp'] as const) {
      const move = chooseAiMove(fen, level, () => 0.99);
      expect(move?.from).toBe('e4');
      expect(move?.to).toBe('d5');
    }
  });

  it('finds mate in one on sharp', () => {
    const fen = '6k1/5ppp/8/8/8/8/5PPP/R5K1 w - - 0 1';
    const move = chooseAiMove(fen, 'sharp', steadyRandom);
    expect(move?.from).toBe('a1');
    expect(move?.to).toBe('a8');
  });

  it('never returns a move when the game is over', () => {
    expect(chooseAiMove('7k/6Q1/6K1/8/8/8/8/8 b - - 0 1', 'sharp', steadyRandom)).toBeNull();
  });
});

describe('outcomes', () => {
  const winStatus = chessStatus('7k/6Q1/6K1/8/8/8/8/8 b - - 0 1');

  it('scores AI wins by level and tracks sharp wins', () => {
    const gentle = describeOutcome('ai', 'gentle', winStatus, 22);
    expect(gentle.score).toBe(100);
    expect(gentle.delta).toEqual({ aiWins: 1, sharpWins: 0 });
    const sharp = describeOutcome('ai', 'sharp', winStatus, 40);
    expect(sharp.score).toBe(300);
    expect(sharp.delta).toEqual({ aiWins: 1, sharpWins: 1 });
    expect(sharp.extra.lastResult).toBe('win');
  });

  it('scores draws and losses lower than wins', () => {
    const draw = chessStatus('7k/5Q2/6K1/8/8/8/8/8 b - - 0 1');
    expect(describeOutcome('ai', 'steady', draw, 30).score).toBe(40);
    const lossStatus = chessStatus('7k/6Q1/6K1/8/8/8/8/8 b - - 0 1');
    expect(describeOutcome('ai', 'steady', { ...lossStatus, winner: 'b' }, 30).score).toBe(10);
  });

  it('records local games', () => {
    const local = describeOutcome('local', 'gentle', winStatus, 31);
    expect(local.score).toBe(10);
    expect(local.delta).toEqual({ localGames: 1 });
    expect(local.extra.lastMode).toBe('local');
    expect(local.extra.lastLevel).toBeNull();
  });
});

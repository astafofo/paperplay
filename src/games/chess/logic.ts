import { Chess, type Color, type Move, type PieceSymbol, type Square } from 'chess.js';

export type ChessMode = 'ai' | 'local';
export type ChessLevel = 'gentle' | 'steady' | 'sharp';
export type PromotionPiece = 'q' | 'r' | 'b' | 'n';

export interface ChessLevelDef {
  id: ChessLevel;
  label: string;
  hint: string;
  depth: number;
  /** Random evaluation jitter in centipawns so the computer is not robotic. */
  noise: number;
  /** Chance per turn to play any legal move instead of the searched one. */
  slip: number;
  winScore: number;
}

export const CHESS_LEVELS: Record<ChessLevel, ChessLevelDef> = {
  gentle: {
    id: 'gentle',
    label: 'Gentle',
    hint: 'Looks one move ahead and sometimes gets distracted.',
    depth: 1,
    noise: 55,
    slip: 0.24,
    winScore: 100,
  },
  steady: {
    id: 'steady',
    label: 'Steady',
    hint: 'Looks two moves ahead. Punishes loose pieces.',
    depth: 2,
    noise: 18,
    slip: 0.04,
    winScore: 200,
  },
  sharp: {
    id: 'sharp',
    label: 'Sharp',
    hint: 'Looks three moves ahead with a clean eye for tactics.',
    depth: 3,
    noise: 0,
    slip: 0,
    winScore: 300,
  },
};

export const CHESS_LEVEL_ORDER: ChessLevel[] = ['gentle', 'steady', 'sharp'];
export const CHESS_MODE_LABELS: Record<ChessMode, string> = {
  ai: 'Play the computer',
  local: 'Two players, one board',
};

export interface BoardPiece {
  square: Square;
  type: PieceSymbol;
  color: Color;
}

export type BoardCell = BoardPiece | null;

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'] as const;

/** Index 0 = a8 (top-left), 63 = h1 (bottom-right). */
export function indexToSquare(index: number): Square {
  const file = FILES[index % 8];
  const rank = 8 - Math.floor(index / 8);
  return `${file}${rank}` as Square;
}

export function squareToIndex(square: Square): number {
  const file = FILES.indexOf(square[0] as (typeof FILES)[number]);
  const rank = Number(square[1]);
  return (8 - rank) * 8 + file;
}

/** Parses a FEN into 64 cells ordered from a8 to h1. */
export function boardFromFen(fen: string): BoardCell[] {
  const cells: BoardCell[] = new Array<BoardCell>(64).fill(null);
  const placement = fen.split(' ')[0] ?? '';
  let index = 0;
  for (const ch of placement) {
    if (ch === '/') continue;
    if (ch >= '1' && ch <= '8') {
      index += Number(ch);
      continue;
    }
    if (index >= 64) break;
    const lower = ch.toLowerCase() as PieceSymbol;
    cells[index] = {
      square: indexToSquare(index),
      type: lower,
      color: ch === lower ? 'b' : 'w',
    };
    index += 1;
  }
  return cells;
}

export interface ChessStatus {
  over: boolean;
  kind: 'ongoing' | 'checkmate' | 'stalemate' | 'draw';
  winner: Color | null;
  inCheck: boolean;
  turn: Color;
  reason: string;
}

export function chessStatus(fen: string): ChessStatus {
  return statusOfGame(new Chess(fen));
}

/** Status for a live game; unlike chessStatus(fen) this keeps repetition history. */
export function statusOfGame(chess: Chess): ChessStatus {
  const turn = chess.turn();
  const inCheck = chess.inCheck();
  if (chess.isCheckmate()) {
    return { over: true, kind: 'checkmate', winner: turn === 'w' ? 'b' : 'w', inCheck: true, turn, reason: 'Checkmate' };
  }
  if (chess.isStalemate()) {
    return { over: true, kind: 'stalemate', winner: null, inCheck: false, turn, reason: 'Stalemate' };
  }
  if (chess.isInsufficientMaterial()) {
    return { over: true, kind: 'draw', winner: null, inCheck, turn, reason: 'Insufficient material' };
  }
  if (chess.isThreefoldRepetition()) {
    return { over: true, kind: 'draw', winner: null, inCheck, turn, reason: 'Threefold repetition' };
  }
  if (chess.isDrawByFiftyMoves()) {
    return { over: true, kind: 'draw', winner: null, inCheck, turn, reason: 'Fifty-move rule' };
  }
  return { over: false, kind: 'ongoing', winner: null, inCheck, turn, reason: '' };
}

export interface ChessHistoryItem {
  san: string;
  color: Color;
}

export function historyOf(chess: Chess): ChessHistoryItem[] {
  return (chess.history({ verbose: true }) as Move[]).map((m) => ({ san: m.san, color: m.color }));
}

export function lastMoveOf(chess: Chess): { from: Square; to: Square } | null {
  const moves = chess.history({ verbose: true }) as Move[];
  const last = moves[moves.length - 1];
  return last ? { from: last.from, to: last.to } : null;
}

/* ————————————————————————— Evaluation ————————————————————————— */

const PIECE_VALUE: Record<PieceSymbol, number> = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 0 };

// Piece-square tables, written from White's view with index 0 = a8.
const PST_PAWN = [
  0, 0, 0, 0, 0, 0, 0, 0,
  50, 50, 50, 50, 50, 50, 50, 50,
  10, 10, 20, 30, 30, 20, 10, 10,
  5, 5, 10, 25, 25, 10, 5, 5,
  0, 0, 0, 20, 20, 0, 0, 0,
  5, -5, -10, 0, 0, -10, -5, 5,
  5, 10, 10, -20, -20, 10, 10, 5,
  0, 0, 0, 0, 0, 0, 0, 0,
];
const PST_KNIGHT = [
  -50, -40, -30, -30, -30, -30, -40, -50,
  -40, -20, 0, 0, 0, 0, -20, -40,
  -30, 0, 10, 15, 15, 10, 0, -30,
  -30, 5, 15, 20, 20, 15, 5, -30,
  -30, 0, 15, 20, 20, 15, 0, -30,
  -30, 5, 10, 15, 15, 10, 5, -30,
  -40, -20, 0, 5, 5, 0, -20, -40,
  -50, -40, -30, -30, -30, -30, -40, -50,
];
const PST_BISHOP = [
  -20, -10, -10, -10, -10, -10, -10, -20,
  -10, 0, 0, 0, 0, 0, 0, -10,
  -10, 0, 5, 10, 10, 5, 0, -10,
  -10, 5, 5, 10, 10, 5, 5, -10,
  -10, 0, 10, 10, 10, 10, 0, -10,
  -10, 10, 10, 10, 10, 10, 10, -10,
  -10, 5, 0, 0, 0, 0, 5, -10,
  -20, -10, -10, -10, -10, -10, -10, -20,
];
const PST_ROOK = [
  0, 0, 0, 0, 0, 0, 0, 0,
  5, 10, 10, 10, 10, 10, 10, 5,
  -5, 0, 0, 0, 0, 0, 0, -5,
  -5, 0, 0, 0, 0, 0, 0, -5,
  -5, 0, 0, 0, 0, 0, 0, -5,
  -5, 0, 0, 0, 0, 0, 0, -5,
  -5, 0, 0, 0, 0, 0, 0, -5,
  0, 0, 0, 5, 5, 0, 0, 0,
];
const PST_QUEEN = [
  -20, -10, -10, -5, -5, -10, -10, -20,
  -10, 0, 0, 0, 0, 0, 0, -10,
  -10, 0, 5, 5, 5, 5, 0, -10,
  -5, 0, 5, 5, 5, 5, 0, -5,
  0, 0, 5, 5, 5, 5, 0, -5,
  -10, 5, 5, 5, 5, 5, 0, -10,
  -10, 0, 5, 0, 0, 0, 0, -10,
  -20, -10, -10, -5, -5, -10, -10, -20,
];
const PST_KING_MID = [
  -30, -40, -40, -50, -50, -40, -40, -30,
  -30, -40, -40, -50, -50, -40, -40, -30,
  -30, -40, -40, -50, -50, -40, -40, -30,
  -30, -40, -40, -50, -50, -40, -40, -30,
  -20, -30, -30, -40, -40, -30, -30, -20,
  -10, -20, -20, -20, -20, -20, -20, -10,
  20, 20, 0, 0, 0, 0, 20, 20,
  20, 30, 10, 0, 0, 10, 30, 20,
];
const PST_KING_END = [
  -50, -40, -30, -20, -20, -30, -40, -50,
  -30, -20, -10, 0, 0, -10, -20, -30,
  -30, -10, 20, 30, 30, 20, -10, -30,
  -30, -10, 30, 40, 40, 30, -10, -30,
  -30, -10, 30, 40, 40, 30, -10, -30,
  -30, -10, 20, 30, 30, 20, -10, -30,
  -30, -30, 0, 0, 0, 0, -30, -30,
  -50, -30, -30, -30, -30, -30, -30, -50,
];

const PST: Record<PieceSymbol, number[]> = {
  p: PST_PAWN,
  n: PST_KNIGHT,
  b: PST_BISHOP,
  r: PST_ROOK,
  q: PST_QUEEN,
  k: PST_KING_MID,
};

export const MATE_SCORE = 100000;

/** Static evaluation in centipawns; positive favours White. */
export function evaluateFen(fen: string): number {
  const cells = boardFromFen(fen);
  let material = 0;
  let score = 0;
  for (const cell of cells) {
    if (cell && cell.type !== 'k' && cell.type !== 'p') material += PIECE_VALUE[cell.type];
  }
  const endgame = material <= 1300;
  for (let i = 0; i < 64; i += 1) {
    const cell = cells[i];
    if (!cell) continue;
    const table = cell.type === 'k' ? (endgame ? PST_KING_END : PST_KING_MID) : PST[cell.type];
    const positional = cell.color === 'w' ? table[i] : table[63 - i];
    const value = PIECE_VALUE[cell.type] + positional;
    score += cell.color === 'w' ? value : -value;
  }
  return score;
}

function movePriority(m: Move): number {
  let score = 0;
  if (m.captured) score += 10 * PIECE_VALUE[m.captured] - PIECE_VALUE[m.piece];
  if (m.promotion) score += 850;
  if (m.san.includes('#')) score += 20000;
  else if (m.san.includes('+')) score += 40;
  return score;
}

function orderedMoves(chess: Chess): Move[] {
  const moves = chess.moves({ verbose: true }) as Move[];
  return moves.sort((a, b) => movePriority(b) - movePriority(a));
}

function negamax(chess: Chess, depth: number, alpha: number, beta: number): number {
  if (chess.isCheckmate()) return -MATE_SCORE - depth;
  if (chess.isStalemate() || chess.isInsufficientMaterial() || chess.isThreefoldRepetition()) return 0;
  if (chess.isDrawByFiftyMoves()) return 0;
  if (depth <= 0) {
    const e = evaluateFen(chess.fen());
    return chess.turn() === 'w' ? e : -e;
  }
  const moves = orderedMoves(chess);
  let best = -Infinity;
  for (const m of moves) {
    chess.move({ from: m.from, to: m.to, promotion: m.promotion });
    const score = -negamax(chess, depth - 1, -beta, -alpha);
    chess.undo();
    if (score > best) best = score;
    if (best > alpha) alpha = best;
    if (alpha >= beta) break;
  }
  return best === -Infinity ? 0 : best;
}

export interface AiMove {
  from: Square;
  to: Square;
  promotion?: PromotionPiece;
}

function asPromotion(promotion: Move['promotion']): PromotionPiece | undefined {
  return promotion === 'q' || promotion === 'r' || promotion === 'b' || promotion === 'n' ? promotion : undefined;
}

/**
 * Picks a move for the side to move in `fen`. Uses alpha-beta negamax with a
 * material + piece-square evaluation, softened by level-specific jitter.
 */
export function chooseAiMove(
  fen: string,
  level: ChessLevel,
  random: () => number = Math.random,
): AiMove | null {
  const def = CHESS_LEVELS[level];
  const chess = new Chess(fen);
  const rootMoves = orderedMoves(chess);
  if (rootMoves.length === 0) return null;

  if (def.slip > 0 && random() < def.slip) {
    const pick = rootMoves[Math.min(rootMoves.length - 1, Math.floor(random() * rootMoves.length))];
    return { from: pick.from, to: pick.to, promotion: asPromotion(pick.promotion) };
  }

  let bestScore = -Infinity;
  let best: Move = rootMoves[0];
  let alpha = -Infinity;
  for (const m of rootMoves) {
    chess.move({ from: m.from, to: m.to, promotion: m.promotion });
    let score = -negamax(chess, def.depth - 1, -Infinity, -alpha);
    chess.undo();
    if (def.noise > 0 && Math.abs(score) < MATE_SCORE / 2) {
      score += (random() - 0.5) * 2 * def.noise;
    }
    if (score > bestScore) {
      bestScore = score;
      best = m;
    }
    if (score > alpha) alpha = score;
  }
  return { from: best.from, to: best.to, promotion: asPromotion(best.promotion) };
}

/* ————————————————————————— Outcomes ————————————————————————— */

export interface ChessOutcome {
  kind: 'win' | 'loss' | 'draw' | 'local';
  score: number;
  label: string;
  stamp: string;
  title: string;
  line: string;
  eyebrow: string;
  delta: { aiWins?: number; sharpWins?: number; localGames?: number };
  extra: { lastResult: string; lastMode: ChessMode; lastLevel: ChessLevel | null };
}

export function describeOutcome(
  mode: ChessMode,
  level: ChessLevel,
  status: ChessStatus,
  moveCount: number,
): ChessOutcome {
  const movesWord = `${moveCount} ${moveCount === 1 ? 'move' : 'moves'}`;
  const extra = {
    lastResult: '',
    lastMode: mode,
    lastLevel: mode === 'ai' ? level : null,
  };

  if (mode === 'local') {
    const stamp = status.winner === 'w' ? '1–0' : status.winner === 'b' ? '0–1' : '½–½';
    const title =
      status.winner === 'w' ? 'White takes the game.' : status.winner === 'b' ? 'Black takes the game.' : 'An even sheet.';
    const line = status.winner
      ? `A local game between two chairs, finished by ${status.reason.toLowerCase()} in ${movesWord}.`
      : `A local game between two chairs, drawn by ${status.reason.toLowerCase()} after ${movesWord}.`;
    return {
      kind: 'local',
      score: 10,
      label: `Local · ${stamp} · ${movesWord}`,
      stamp,
      title,
      line,
      eyebrow: 'Local game complete',
      delta: { localGames: 1 },
      extra: { ...extra, lastResult: status.winner ? `${status.winner}Win` : 'draw' },
    };
  }

  const def = CHESS_LEVELS[level];
  const levelIndex = CHESS_LEVEL_ORDER.indexOf(level) + 1;
  const labelBase = def.label;

  if (status.winner === 'w') {
    return {
      kind: 'win',
      score: def.winScore,
      label: `Win vs ${labelBase} · ${movesWord}`,
      stamp: '1–0',
      title:
        level === 'sharp'
          ? 'Sharp, and you still won.'
          : level === 'steady'
            ? 'A steady win.'
            : 'The gentle machine folds.',
      line: `Checkmate in ${movesWord} against the ${labelBase} computer. A result worth keeping in the folio.`,
      eyebrow: `Checkmate · vs ${labelBase}`,
      delta: { aiWins: 1, sharpWins: level === 'sharp' ? 1 : 0 },
      extra: { ...extra, lastResult: 'win' },
    };
  }
  if (status.winner === 'b') {
    return {
      kind: 'loss',
      score: levelIndex * 5,
      label: `Loss vs ${labelBase} · ${movesWord}`,
      stamp: '0–1',
      title: 'The computer holds.',
      line: `Checkmate against you on ${labelBase} after ${movesWord}. Watch for loose pieces — or step down a level while you warm up.`,
      eyebrow: `Checkmate · vs ${labelBase}`,
      delta: {},
      extra: { ...extra, lastResult: 'loss' },
    };
  }
  return {
    kind: 'draw',
    score: levelIndex * 20,
    label: `Draw vs ${labelBase} · ${movesWord}`,
    stamp: '½–½',
    title: 'An even sheet.',
    line: `A draw by ${status.reason.toLowerCase()} after ${movesWord}. Neither side gave ground against the ${labelBase} computer.`,
    eyebrow: `Draw · vs ${labelBase}`,
    delta: {},
    extra: { ...extra, lastResult: 'draw' },
  };
}

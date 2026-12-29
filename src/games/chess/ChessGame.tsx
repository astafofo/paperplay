import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
} from 'react';
import { Play, RotateCcw, Undo2, Users, Cpu, Crown } from 'lucide-react';
import { Chess, type Color, type Move, type PieceSymbol, type Square } from 'chess.js';
import { useGame } from '../GameContext';
import { useGameSession } from '../useGameSession';
import type { GameProps } from '../types';
import { useGameProgress } from '../../lib/store';
import { GameArtwork } from '../../components/GameArtwork';
import { PieceGlyph } from './PieceGlyph';
import {
  CHESS_LEVELS,
  CHESS_LEVEL_ORDER,
  CHESS_MODE_LABELS,
  boardFromFen,
  chooseAiMove,
  describeOutcome,
  historyOf,
  indexToSquare,
  lastMoveOf,
  squareToIndex,
  statusOfGame,
  type BoardCell,
  type ChessHistoryItem,
  type ChessLevel,
  type ChessMode,
  type ChessOutcome,
  type ChessStatus,
  type PromotionPiece,
} from './logic';
import './chess.css';

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'] as const;

const PIECE_NAMES: Record<PieceSymbol, string> = {
  p: 'pawn',
  n: 'knight',
  b: 'bishop',
  r: 'rook',
  q: 'queen',
  k: 'king',
};

const START_COUNTS: Record<PieceSymbol, number> = { p: 8, n: 2, b: 2, r: 2, q: 1, k: 1 };
const CAPTURE_ORDER: PieceSymbol[] = ['q', 'r', 'b', 'n', 'p'];
const PROMOTION_ORDER: PromotionPiece[] = ['q', 'r', 'b', 'n'];
const PROMOTION_NAMES: Record<PromotionPiece, string> = {
  q: 'Queen',
  r: 'Rook',
  b: 'Bishop',
  n: 'Knight',
};

let savedMode: ChessMode = 'ai';
let savedLevel: ChessLevel = 'gentle';

interface ChessView {
  fen: string;
  cells: BoardCell[];
  status: ChessStatus;
  history: ChessHistoryItem[];
  lastMove: { from: Square; to: Square } | null;
  turn: Color;
}

type ChessResult = ChessOutcome & { moveCount: number };

interface PendingPromotion {
  from: Square;
  to: Square;
  color: Color;
}

function viewOf(chess: Chess): ChessView {
  const fen = chess.fen();
  return {
    fen,
    cells: boardFromFen(fen),
    status: statusOfGame(chess),
    history: historyOf(chess),
    lastMove: lastMoveOf(chess),
    turn: chess.turn(),
  };
}

function capturedBy(cells: BoardCell[], capturer: Color): PieceSymbol[] {
  const victim: Color = capturer === 'w' ? 'b' : 'w';
  const counts: Record<PieceSymbol, number> = { p: 0, n: 0, b: 0, r: 0, q: 0, k: 0 };
  for (const cell of cells) {
    if (cell && cell.color === victim) counts[cell.type] += 1;
  }
  const out: PieceSymbol[] = [];
  for (const type of CAPTURE_ORDER) {
    const missing = Math.max(0, START_COUNTS[type] - counts[type]);
    for (let i = 0; i < missing; i += 1) out.push(type);
  }
  return out;
}

interface PlayerBarProps {
  tone: Color;
  name: string;
  meta: string;
  captured: PieceSymbol[];
  active: boolean;
  icon: 'user' | 'cpu' | 'crown';
}

function PlayerBar({ tone, name, meta, captured, active, icon }: PlayerBarProps) {
  const Icon = icon === 'cpu' ? Cpu : icon === 'user' ? Users : Crown;
  return (
    <div className={`chess-player${active ? ' is-active' : ''}`} data-tone={tone}>
      <span className="chess-player__badge" aria-hidden="true">
        <PieceGlyph type="k" color={tone} />
      </span>
      <span className="chess-player__name">
        <strong>
          <Icon size={13} aria-hidden="true" /> {name}
        </strong>
        <span>{meta}</span>
      </span>
      <span className="chess-player__tray" aria-label={`${captured.length} captured`}>
        {captured.length === 0 ? (
          <span className="chess-player__none">No captures</span>
        ) : (
          captured.map((type, i) => (
            <span key={`${type}-${i}`} className="chess-player__captured">
              <PieceGlyph type={type} color={tone === 'w' ? 'b' : 'w'} />
            </span>
          ))
        )}
      </span>
    </div>
  );
}

export default function ChessGame({ autoStart = false }: GameProps) {
  const { phase, paused, sfx, recordScore, setPhase } = useGame();
  const progress = useGameProgress('chess');
  useGameSession(phase, paused);

  const gameRef = useRef<Chess>(new Chess());
  const [mode, setMode] = useState<ChessMode>(savedMode);
  const [level, setLevel] = useState<ChessLevel>(savedLevel);
  const [view, setView] = useState<ChessView>(() => viewOf(new Chess()));
  const [selected, setSelected] = useState<Square | null>(null);
  const [pendingPromotion, setPendingPromotion] = useState<PendingPromotion | null>(null);
  const [cursor, setCursor] = useState(() => squareToIndex('e2'));
  const [result, setResult] = useState<ChessResult | null>(null);

  const reportedRef = useRef(false);
  const autoStartedRef = useRef(false);
  const squareRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const promoFirstRef = useRef<HTMLButtonElement>(null);
  const movesScrollRef = useRef<HTMLDivElement>(null);

  const status = view.status;
  const thinking =
    phase === 'playing' && !paused && mode === 'ai' && view.turn === 'b' && !pendingPromotion && !status.over;
  const canInteract =
    phase === 'playing' &&
    !paused &&
    !thinking &&
    !pendingPromotion &&
    !status.over &&
    (mode === 'local' || view.turn === 'w');

  const selectedMoves = useMemo<Move[]>(() => {
    if (!selected) return [];
    const chess = new Chess(view.fen);
    return chess.moves({ square: selected, verbose: true }) as Move[];
  }, [selected, view.fen]);

  const targetSquares = useMemo(() => new Set(selectedMoves.map((m) => m.to)), [selectedMoves]);

  const startRound = useCallback(
    (nextMode: ChessMode = mode, nextLevel: ChessLevel = level) => {
      savedMode = nextMode;
      savedLevel = nextLevel;
      setMode(nextMode);
      setLevel(nextLevel);
      const chess = new Chess();
      gameRef.current = chess;
      reportedRef.current = false;
      setView(viewOf(chess));
      setSelected(null);
      setPendingPromotion(null);
      setResult(null);
      setCursor(squareToIndex('e2'));
      setPhase('playing');
      sfx('page');
    },
    [level, mode, setPhase, sfx],
  );

  useEffect(() => {
    if (!autoStart || autoStartedRef.current) return;
    autoStartedRef.current = true;
    startRound(savedMode, savedLevel);
  }, [autoStart, startRound]);

  const commitMove = useCallback(
    (from: Square, to: Square, promotion?: PromotionPiece) => {
      const chess = gameRef.current;
      let mv: Move;
      try {
        mv = chess.move({ from, to, promotion });
      } catch {
        return;
      }
      if (!mv) return;
      const next = viewOf(chess);
      setView(next);
      setSelected(null);
      setPendingPromotion(null);
      setCursor(squareToIndex(to));

      if (next.status.kind === 'checkmate') {
        const playerWon = mode === 'local' || next.status.winner === 'w';
        sfx(playerWon ? 'win' : 'lose');
      } else if (next.status.over) {
        sfx('thud');
      } else if (next.status.inCheck) {
        sfx('check');
      } else if (mv.captured) {
        sfx('capture');
      } else if (mv.promotion) {
        sfx('star');
      } else if (mv.flags.includes('k') || mv.flags.includes('q')) {
        sfx('flip');
      } else {
        sfx('move');
      }
    },
    [mode, sfx],
  );

  // Record the finished game once and raise the end sheet.
  useEffect(() => {
    if (phase !== 'playing' || !view.status.over || reportedRef.current) return;
    reportedRef.current = true;
    const outcome = describeOutcome(mode, level, view.status, view.history.length);
    recordScore(outcome.score, {
      label: outcome.label,
      extra: outcome.extra,
      extraDelta: outcome.delta,
    });
    setResult({ ...outcome, moveCount: view.history.length });
    setPhase('ended');
  }, [level, mode, phase, recordScore, setPhase, view]);

  // Computer opponent: thinks after a short pause, cancelled cleanly on pause/unmount.
  useEffect(() => {
    if (phase !== 'playing' || paused || mode !== 'ai' || status.over || view.turn !== 'b' || pendingPromotion) {
      return;
    }
    let cancelled = false;
    const timer = window.setTimeout(() => {
      if (cancelled) return;
      const move = chooseAiMove(gameRef.current.fen(), level);
      if (cancelled) return;
      if (move) commitMove(move.from, move.to, move.promotion);
    }, 430);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [phase, paused, mode, level, status.over, view.turn, view.fen, pendingPromotion, commitMove]);

  // Focus the queen button as soon as the promotion chooser opens.
  useEffect(() => {
    if (!pendingPromotion) return;
    const timer = window.setTimeout(() => promoFirstRef.current?.focus(), 30);
    return () => window.clearTimeout(timer);
  }, [pendingPromotion]);

  // Keep the score sheet pinned to the latest move.
  useEffect(() => {
    const el = movesScrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [view.history.length]);

  const handleSquare = (index: number) => {
    const square = indexToSquare(index);
    setCursor(index);
    if (!canInteract) return;
    const cell = view.cells[index];

    if (selected) {
      const candidates = selectedMoves.filter((m) => m.to === square);
      if (candidates.length > 0) {
        const withPromotion = candidates.find((m) => Boolean(m.promotion));
        if (withPromotion) {
          setPendingPromotion({ from: selected, to: square, color: view.turn });
          sfx('tap');
          return;
        }
        commitMove(selected, square);
        return;
      }
      if (cell && cell.color === view.turn && square !== selected) {
        setSelected(square);
        sfx('select');
        return;
      }
      setSelected(null);
      return;
    }

    if (cell && cell.color === view.turn) {
      setSelected(square);
      sfx('select');
    }
  };

  const onBoardKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    const key = event.key;
    let row = Math.floor(cursor / 8);
    let col = cursor % 8;
    if (key === 'ArrowUp') row = Math.max(0, row - 1);
    else if (key === 'ArrowDown') row = Math.min(7, row + 1);
    else if (key === 'ArrowLeft') col = Math.max(0, col - 1);
    else if (key === 'ArrowRight') col = Math.min(7, col + 1);
    else if (key === 'Home') {
      row = 7;
      col = 0;
    } else if (key === 'End') {
      row = 0;
      col = 7;
    } else {
      return;
    }
    event.preventDefault();
    const next = row * 8 + col;
    setCursor(next);
    squareRefs.current[next]?.focus();
  };

  const undoMove = useCallback(() => {
    if (phase !== 'playing' || paused || thinking || view.status.over || view.history.length === 0) return;
    const chess = gameRef.current;
    let plies = 1;
    if (mode === 'ai' && chess.turn() === 'w') plies = Math.min(2, view.history.length);
    for (let i = 0; i < plies; i += 1) chess.undo();
    reportedRef.current = false;
    const next = viewOf(chess);
    setView(next);
    setSelected(null);
    setPendingPromotion(null);
    if (next.lastMove) setCursor(squareToIndex(next.lastMove.to));
    sfx('page');
  }, [mode, paused, phase, sfx, thinking, view.history.length, view.status.over]);

  const backToTitle = () => {
    setSelected(null);
    setPendingPromotion(null);
    setResult(null);
    setPhase('title');
  };

  const choosePromotion = (piece: PromotionPiece) => {
    if (!pendingPromotion) return;
    commitMove(pendingPromotion.from, pendingPromotion.to, piece);
  };

  const moveRows = useMemo(() => {
    const rows: Array<{ no: number; white?: ChessHistoryItem; black?: ChessHistoryItem }> = [];
    for (let i = 0; i < view.history.length; i += 2) {
      rows.push({ no: i / 2 + 1, white: view.history[i], black: view.history[i + 1] });
    }
    return rows;
  }, [view.history]);

  const whiteCaptured = useMemo(() => capturedBy(view.cells, 'w'), [view.cells]);
  const blackCaptured = useMemo(() => capturedBy(view.cells, 'b'), [view.cells]);

  const fullMoves = Math.floor(view.history.length / 2) + 1;
  const isAiTurn = mode === 'ai' && view.turn === 'b' && !status.over;
  const winnerLabel =
    status.winner === 'w' ? 'White wins' : status.winner === 'b' ? 'Black wins' : status.reason;

  let statusLine: string;
  if (status.kind === 'checkmate') statusLine = `Checkmate — ${winnerLabel}`;
  else if (status.over) statusLine = `Draw — ${status.reason}`;
  else if (isAiTurn) statusLine = thinking ? 'The computer is thinking…' : 'The computer is to move';
  else statusLine = view.turn === 'w' ? 'White to move' : 'Black to move';

  const statusSub =
    status.kind === 'checkmate'
      ? 'The king has nowhere left to fold.'
      : status.over
        ? 'Honours even on the sheet.'
        : status.inCheck
          ? 'Check — the king must be kept safe.'
          : isAiTurn
            ? 'Watch the board while it considers.'
            : `${fullMoves}${fullMoves === 1 ? 'st' : fullMoves === 2 ? 'nd' : fullMoves === 3 ? 'rd' : 'th'} move · ${mode === 'ai' ? 'you are White' : 'White opens'}`;

  const titleScreen = (
    <div className="game-screen">
      <div className="game-poster title-split chess-title">
        <div className="title-split__art art-leaf chess-title__leaf">
          <div className="art-leaf__scene">
            <GameArtwork id="chess" />
          </div>
          <div className="art-leaf__body">
            <p className="art-leaf__caption">Sixty-four squares and a whole army, folded flat.</p>
            <div className="art-leaf__chips">
              <span>Full rules</span>
              <span>Two players or AI</span>
              <span>Three strengths</span>
            </div>
          </div>
        </div>

        <div className="title-split__copy">
          <span className="eyebrow">Plate 07 · Strategy · 1–2 players</span>
          <h2 className="game-poster__title">
            Paper <em>Chess</em>
          </h2>
          <p className="game-poster__tagline">An old game, newly creased.</p>
          <p className="game-poster__lead">
            An origami army on a paper board. Castle, promote and take en passant under the full rules of
            chess — against a friend at the same table, or the folded computer at three strengths.
          </p>

          <div className="chess-setup">
            <div className="chess-setup__group">
              <span className="chess-setup__label">Opponent</span>
              <div className="game-difficulty chess-mode" role="group" aria-label="Choose opponent">
                {(['ai', 'local'] as ChessMode[]).map((m) => (
                  <button
                    key={m}
                    type="button"
                    className="game-difficulty__btn"
                    aria-pressed={mode === m}
                    onClick={() => {
                      setMode(m);
                      savedMode = m;
                      sfx('tap');
                    }}
                  >
                    <span className="game-difficulty__label">{CHESS_MODE_LABELS[m]}</span>
                    <span className="game-difficulty__hint">
                      {m === 'ai' ? 'You play White.' : 'Pass the board back and forth.'}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            {mode === 'ai' ? (
              <div className="chess-setup__group">
                <span className="chess-setup__label">Computer strength</span>
                <div className="game-difficulty" role="group" aria-label="Choose computer strength">
                  {CHESS_LEVEL_ORDER.map((id) => (
                    <button
                      key={id}
                      type="button"
                      className="game-difficulty__btn"
                      aria-pressed={level === id}
                      onClick={() => {
                        setLevel(id);
                        savedLevel = id;
                        sfx('tap');
                      }}
                    >
                      <span className="game-difficulty__label">{CHESS_LEVELS[id].label}</span>
                      <span className="game-difficulty__hint">{CHESS_LEVELS[id].hint}</span>
                    </button>
                  ))}
                </div>
              </div>
            ) : null}
          </div>

          <ol className="game-poster__steps">
            <li>
              <span>01</span> Select a piece to see every legal square. Tap a marked square to move.
            </li>
            <li>
              <span>02</span> Castling, promotion, en passant and the draw rules all apply.
            </li>
            <li>
              <span>03</span> Beat the computer to earn up to 300 points — Sharp pays best.
            </li>
          </ol>

          <div className="game-actions">
            <button type="button" className="btn btn--coral btn--lg" onClick={() => startRound(mode, level)}>
              <Play size={18} fill="currentColor" aria-hidden="true" /> Set the board
            </button>
            <span className="game-note" style={{ marginTop: 0 }}>
              Keys: Tab to the board, arrows move, Enter selects
            </span>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="chess-game">
      {phase === 'title' ? (
        titleScreen
      ) : (
        <>
          <div className="chess-body">
            <div className="chess-column">
              <PlayerBar
                tone="b"
                name={mode === 'ai' ? 'Computer' : 'Black'}
                meta={mode === 'ai' ? CHESS_LEVELS[level].label : 'Second player'}
                captured={blackCaptured}
                active={!status.over && view.turn === 'b'}
                icon={mode === 'ai' ? 'cpu' : 'crown'}
              />

              <div className="chess-board-wrap">
                <div
                  className="chess-board"
                  role="grid"
                  aria-label={`Chess board. ${statusLine}.`}
                  data-locked={!canInteract}
                  onKeyDown={onBoardKeyDown}
                >
                  {view.cells.map((cell, index) => {
                    const square = indexToSquare(index);
                    const row = Math.floor(index / 8);
                    const col = index % 8;
                    const dark = (row + col) % 2 === 1;
                    const isSelected = selected === square;
                    const isTarget = targetSquares.has(square);
                    const targetMove = isTarget ? selectedMoves.find((m) => m.to === square) : undefined;
                    const isCapture = Boolean(targetMove && (targetMove.captured || targetMove.flags.includes('e')));
                    const isLast = Boolean(view.lastMove && (view.lastMove.from === square || view.lastMove.to === square));
                    const isCheck = Boolean(
                      status.inCheck && cell && cell.type === 'k' && cell.color === view.turn,
                    );
                    const label = cell
                      ? `${cell.color === 'w' ? 'White' : 'Black'} ${PIECE_NAMES[cell.type]}`
                      : 'empty';
                    return (
                      <button
                        key={square}
                        ref={(el) => {
                          squareRefs.current[index] = el;
                        }}
                        type="button"
                        role="gridcell"
                        className={[
                          'chess-sq',
                          dark ? 'chess-sq--dark' : 'chess-sq--light',
                          isSelected ? 'is-selected' : '',
                          isTarget ? 'is-target' : '',
                          isCapture ? 'is-capture' : '',
                          isLast ? 'is-last' : '',
                          isCheck ? 'is-check' : '',
                        ]
                          .filter(Boolean)
                          .join(' ')}
                        data-square={square}
                        tabIndex={cursor === index ? 0 : -1}
                        aria-label={`${square}, ${label}${isTarget ? (isCapture ? ', capture' : ', legal move') : ''}`}
                        aria-pressed={isSelected}
                        onFocus={() => setCursor(index)}
                        onClick={() => handleSquare(index)}
                      >
                        {row === 7 ? (
                          <span className="chess-sq__file" aria-hidden="true">
                            {FILES[col]}
                          </span>
                        ) : null}
                        {col === 0 ? (
                          <span className="chess-sq__rank" aria-hidden="true">
                            {8 - row}
                          </span>
                        ) : null}
                        {cell ? (
                          <span className="chess-sq__piece">
                            <PieceGlyph type={cell.type} color={cell.color} />
                          </span>
                        ) : null}
                      </button>
                    );
                  })}
                </div>

                {pendingPromotion ? (
                  <div className="chess-promo" role="dialog" aria-modal="true" aria-labelledby="chess-promo-title">
                    <div className="chess-promo__card">
                      <span className="eyebrow">Pawn reaches the far rank</span>
                      <h3 id="chess-promo-title">Fold it into…</h3>
                      <div className="chess-promo__choices">
                        {PROMOTION_ORDER.map((piece, i) => (
                          <button
                            key={piece}
                            ref={i === 0 ? promoFirstRef : undefined}
                            type="button"
                            className="chess-promo__btn"
                            aria-label={`Promote to ${PROMOTION_NAMES[piece]}`}
                            onClick={() => choosePromotion(piece)}
                          >
                            <PieceGlyph type={piece} color={pendingPromotion.color} />
                            <span>{PROMOTION_NAMES[piece]}</span>
                          </button>
                        ))}
                      </div>
                      <button
                        type="button"
                        className="btn btn--ghost chess-promo__cancel"
                        onClick={() => {
                          setPendingPromotion(null);
                          sfx('tap');
                        }}
                      >
                        Keep the pawn back
                      </button>
                    </div>
                  </div>
                ) : null}
              </div>

              <PlayerBar
                tone="w"
                name={mode === 'ai' ? 'You' : 'White'}
                meta={mode === 'ai' ? 'White' : 'First player'}
                captured={whiteCaptured}
                active={!status.over && view.turn === 'w'}
                icon={mode === 'ai' ? 'user' : 'crown'}
              />
            </div>

            <aside className="chess-side" aria-label="Game details">
              <div className="chess-status" aria-live="polite">
                <span className="eyebrow">
                  Move {fullMoves} · {mode === 'ai' ? `vs ${CHESS_LEVELS[level].label}` : 'Local game'}
                </span>
                <strong className="chess-status__line">
                  {isAiTurn && thinking ? <span className="chess-thinking" aria-hidden="true" /> : null}
                  {statusLine}
                </strong>
                <span className="chess-status__sub">{statusSub}</span>
                {status.inCheck && !status.over ? <span className="chess-check-tag">Check</span> : null}
              </div>

              <div className="chess-moves">
                <div className="chess-moves__head">
                  <span>Score sheet</span>
                  <span>{view.history.length} plies</span>
                </div>
                <div className="chess-moves__scroll" ref={movesScrollRef}>
                  {moveRows.length === 0 ? (
                    <p className="chess-moves__empty">No moves yet. White opens the game.</p>
                  ) : (
                    <ol className="chess-moves__list">
                      {moveRows.map((row) => (
                        <li key={row.no}>
                          <span className="chess-moves__no">{row.no}.</span>
                          <span className="chess-moves__san">{row.white?.san ?? ''}</span>
                          <span className="chess-moves__san">{row.black?.san ?? ''}</span>
                        </li>
                      ))}
                    </ol>
                  )}
                </div>
              </div>

              <div className="chess-side__actions">
                <button
                  type="button"
                  className="btn btn--paper chess-undo"
                  onClick={undoMove}
                  disabled={thinking || view.history.length === 0 || paused}
                >
                  <Undo2 size={16} aria-hidden="true" /> Undo move
                </button>
                <span className="chess-side__best">
                  {progress?.bestScore ? `Best ${progress.bestScore} pts` : 'No score on the sheet yet'}
                </span>
              </div>
            </aside>
          </div>

          {phase === 'ended' && result ? (
            <div className="game-end" role="dialog" aria-modal="true" aria-labelledby="chess-end-title">
              <div className="game-end__sheet chess-end">
                <span className="stamp game-end__stamp">{result.stamp}</span>
                <span className="eyebrow">{result.eyebrow}</span>
                <h2 id="chess-end-title">{result.title}</h2>
                <p className="game-end__lead">{result.line}</p>
                <div className="game-end__stats">
                  <div className="game-end__stat">
                    <span>Moves</span>
                    <strong>{Math.ceil(result.moveCount / 2)}</strong>
                  </div>
                  <div className="game-end__stat">
                    <span>Score</span>
                    <strong>{result.score}</strong>
                  </div>
                  <div className="game-end__stat">
                    <span>Mode</span>
                    <strong>{mode === 'ai' ? CHESS_LEVELS[level].label : 'Local'}</strong>
                  </div>
                </div>
                <div className="game-actions game-actions--center">
                  <button
                    type="button"
                    className="btn btn--coral btn--lg"
                    onClick={() => startRound(mode, level)}
                  >
                    <RotateCcw size={17} aria-hidden="true" /> Play again
                  </button>
                  <button type="button" className="btn btn--paper" onClick={backToTitle}>
                    Change setup
                  </button>
                </div>
                <p className="game-end__note">
                  {mode === 'ai'
                    ? `Wins pay ${CHESS_LEVELS[level].winScore} points. Draws and losses still count toward your folio.`
                    : 'Local finishes are saved to your folio and count toward the collection.'}
                </p>
              </div>
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}

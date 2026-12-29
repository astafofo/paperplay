import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { Play, RotateCcw } from 'lucide-react';
import { useGame } from '../GameContext';
import { useGameSession } from '../useGameSession';
import { isTypingTarget, clamp, type GameProps } from '../types';
import { useGameProgress } from '../../lib/store';
import { formatNumber } from '../../lib/format';
import {
  BOARD_SIZE,
  TRAY_SIZE,
  absCells,
  canPlace,
  createTray,
  emptyBoard,
  placePiece,
  previewLines,
  scorePlacement,
  trayHasMove,
  type Board,
  type TrayPiece,
} from './logic';
import './blocks.css';

const PIECE_COLORS = [
  'var(--c-coral)',
  'var(--c-sky)',
  'var(--c-sage)',
  'var(--c-honey)',
  'var(--c-coral-deep)',
  'var(--c-sky-deep)',
];

function colorOf(index: number): string {
  return PIECE_COLORS[(index - 1 + PIECE_COLORS.length) % PIECE_COLORS.length] ?? PIECE_COLORS[0];
}

function pieceName(piece: TrayPiece): string {
  const area = piece.rows * piece.cols;
  if (piece.cells.length === 1) return 'One-square scrap';
  if (piece.cells.length === area) {
    return area === 4 ? 'Four-square tile' : `${area}-square slab`;
  }
  return `${piece.rows} by ${piece.cols} cut piece, ${piece.cells.length} squares`;
}

function PieceMini({ piece }: { piece: TrayPiece }) {
  const filled = new Set(piece.cells.map(([r, c]) => `${r}-${c}`));
  const cells = Array.from({ length: piece.rows * piece.cols }, (_, i) => {
    const r = Math.floor(i / piece.cols);
    const c = i % piece.cols;
    return { key: i, on: filled.has(`${r}-${c}`) };
  });
  return (
    <span
      className="piece-mini"
      style={{ ['--cols' as string]: piece.cols, ['--rows' as string]: piece.rows } as CSSProperties}
      aria-hidden="true"
    >
      {cells.map((cell) => (
        <i key={cell.key} className={cell.on ? 'is-on' : ''} />
      ))}
    </span>
  );
}

interface BlocksResult {
  score: number;
  lines: number;
  bestStreak: number;
  triples: number;
  pieces: number;
  newBest: boolean;
}

export default function BlocksGame({ autoStart = false }: GameProps) {
  const { phase, paused, sfx, recordScore, setPhase } = useGame();
  const progress = useGameProgress('blocks');
  useGameSession(phase, paused);

  const [board, setBoard] = useState<Board>(() => emptyBoard());
  const [tray, setTray] = useState<Array<TrayPiece | null>>(() => [null, null, null]);
  const [selected, setSelected] = useState<number | null>(null);
  const [cursor, setCursor] = useState({ row: 3, col: 2 });
  const [score, setScore] = useState(0);
  const [lines, setLines] = useState(0);
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [triples, setTriples] = useState(0);
  const [pieces, setPieces] = useState(0);
  const [dragPreview, setDragPreview] = useState<{ index: number; row: number; col: number } | null>(null);
  const [dragging, setDragging] = useState(false);
  const [denied, setDenied] = useState(0);
  const [lastGain, setLastGain] = useState<{ amount: number; id: number } | null>(null);
  const [result, setResult] = useState<BlocksResult | null>(null);

  const boardRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{ pointerId: number; index: number; startX: number; startY: number; moved: boolean } | null>(null);
  const autoStartedRef = useRef(false);

  const startRound = useCallback(() => {
    setBoard(emptyBoard());
    setTray(createTray());
    setSelected(0);
    setCursor({ row: 3, col: 2 });
    setScore(0);
    setLines(0);
    setStreak(0);
    setBestStreak(0);
    setTriples(0);
    setPieces(0);
    setDragPreview(null);
    setDragging(false);
    setDenied(0);
    setLastGain(null);
    setResult(null);
    dragRef.current = null;
    setPhase('playing');
    sfx('page');
  }, [setPhase, sfx]);

  useEffect(() => {
    if (!autoStart || autoStartedRef.current) return;
    autoStartedRef.current = true;
    startRound();
  }, [autoStart, startRound]);

  const finishRound = useCallback(
    (finalScore: number, finalLines: number, finalBestStreak: number, finalTriples: number, finalPieces: number) => {
      const prevExtra = progress?.extra ?? {};
      const prevBestLines = typeof prevExtra.bestLines === 'number' ? prevExtra.bestLines : 0;
      const newBest = finalScore > (progress?.bestScore ?? 0) && finalScore > 0;
      const label = `${formatNumber(finalScore)} pts · ${finalLines} ${finalLines === 1 ? 'line' : 'lines'}`;
      recordScore(finalScore, {
        label,
        extra: { bestLines: Math.max(prevBestLines, finalLines) },
        extraDelta: { lines: finalLines, tripleClears: finalTriples, rounds: 1 },
      });
      sfx(newBest ? 'win' : 'lose');
      setSelected(null);
      setDragPreview(null);
      setResult({
        score: finalScore,
        lines: finalLines,
        bestStreak: finalBestStreak,
        triples: finalTriples,
        pieces: finalPieces,
        newBest,
      });
      setPhase('ended');
    },
    [progress, recordScore, setPhase, sfx],
  );

  const commitPlace = useCallback(
    (index: number, row: number, col: number): boolean => {
      if (phase !== 'playing' || paused) return false;
      const piece = tray[index];
      if (!piece) return false;
      if (!canPlace(board, piece, row, col)) {
        setDenied((n) => n + 1);
        sfx('wrong');
        return false;
      }

      const outcome = placePiece(board, piece, row, col);
      const gained = scorePlacement(piece.cells.length, outcome.lines, streak);
      const nextScore = score + gained;
      const nextLines = lines + outcome.lines;
      const nextStreak = outcome.lines > 0 ? streak + 1 : 0;
      const nextBestStreak = Math.max(bestStreak, nextStreak);
      const nextTriples = triples + (outcome.lines >= 3 ? 1 : 0);
      const nextPieces = pieces + 1;

      let nextTray: Array<TrayPiece | null> = tray.map((p, i) => (i === index ? null : p));
      let refilled = false;
      if (nextTray.every((p) => p === null)) {
        nextTray = createTray();
        refilled = true;
      }

      setBoard(outcome.board);
      setTray(nextTray);
      setScore(nextScore);
      setLines(nextLines);
      setStreak(nextStreak);
      setBestStreak(nextBestStreak);
      setTriples(nextTriples);
      setPieces(nextPieces);
      setLastGain({ amount: gained, id: nextPieces });
      setCursor({ row, col });

      const remainingCurrent = nextTray[index];
      if (remainingCurrent) setSelected(index);
      else {
        const firstAvailable = nextTray.findIndex((p) => p !== null);
        setSelected(firstAvailable >= 0 ? firstAvailable : null);
      }

      if (outcome.lines >= 2) sfx('combo');
      else if (outcome.lines === 1) sfx('clear');
      else if (refilled) sfx('page');
      else sfx('place');

      if (!trayHasMove(outcome.board, nextTray)) {
        finishRound(nextScore, nextLines, nextBestStreak, nextTriples, nextPieces);
      }
      return true;
    },
    [bestStreak, board, finishRound, lines, paused, phase, pieces, score, sfx, streak, tray, triples],
  );

  /** Where a dragged piece would land, with its centre under the pointer. */
  const anchorFromPointer = useCallback(
    (piece: TrayPiece, clientX: number, clientY: number): { row: number; col: number } | null => {
      const el = boardRef.current;
      if (!el) return null;
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return null;
      const margin = 14;
      if (
        clientX < rect.left - margin ||
        clientX > rect.right + margin ||
        clientY < rect.top - margin ||
        clientY > rect.bottom + margin
      ) {
        return null;
      }
      const cellW = rect.width / BOARD_SIZE;
      const cellH = rect.height / BOARD_SIZE;
      const rawCol = Math.round((clientX - rect.left) / cellW - piece.cols / 2);
      const rawRow = Math.round((clientY - rect.top) / cellH - piece.rows / 2);
      return {
        row: clamp(rawRow, 0, BOARD_SIZE - piece.rows),
        col: clamp(rawCol, 0, BOARD_SIZE - piece.cols),
      };
    },
    [],
  );

  // Pointer drag listeners live on window while a tray piece is held.
  useEffect(() => {
    if (!dragging) return;

    const onMove = (event: PointerEvent) => {
      const drag = dragRef.current;
      if (!drag || event.pointerId !== drag.pointerId) return;
      if (Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY) > 8) drag.moved = true;
      const piece = tray[drag.index];
      const anchor = piece ? anchorFromPointer(piece, event.clientX, event.clientY) : null;
      setDragPreview(anchor ? { index: drag.index, ...anchor } : null);
    };

    const onEnd = (event: PointerEvent) => {
      const drag = dragRef.current;
      if (!drag || event.pointerId !== drag.pointerId) return;
      const moved = drag.moved || Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY) > 8;
      const piece = tray[drag.index];
      dragRef.current = null;
      setDragging(false);
      setDragPreview(null);
      if (moved && piece) {
        const anchor = anchorFromPointer(piece, event.clientX, event.clientY);
        if (anchor) {
          commitPlace(drag.index, anchor.row, anchor.col);
        } else {
          sfx('tap');
        }
      }
    };

    const onCancel = (event: PointerEvent) => {
      const drag = dragRef.current;
      if (!drag || event.pointerId !== drag.pointerId) return;
      dragRef.current = null;
      setDragging(false);
      setDragPreview(null);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onEnd);
    window.addEventListener('pointercancel', onCancel);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onEnd);
      window.removeEventListener('pointercancel', onCancel);
    };
  }, [anchorFromPointer, commitPlace, dragging, sfx, tray]);

  // Keyboard: arrows move the cursor, Tab switches piece, Enter places, 1–3 pick.
  useEffect(() => {
    if (phase !== 'playing' || paused) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return;
      if (isTypingTarget(event.target)) return;
      const key = event.key;

      if (key === 'Tab') {
        event.preventDefault();
        const available = tray
          .map((piece, index) => (piece ? index : -1))
          .filter((index) => index >= 0);
        if (available.length === 0) return;
        const currentPos = selected !== null ? available.indexOf(selected) : -1;
        const dir = event.shiftKey ? -1 : 1;
        const nextIndex = available[(currentPos + dir + available.length) % available.length];
        setSelected(nextIndex);
        sfx('tap');
        return;
      }

      if (key === 'ArrowLeft' || key === 'a' || key === 'A') {
        event.preventDefault();
        setCursor((c) => ({ ...c, col: clamp(c.col - 1, 0, BOARD_SIZE - 1) }));
        return;
      }
      if (key === 'ArrowRight' || key === 'd' || key === 'D') {
        event.preventDefault();
        setCursor((c) => ({ ...c, col: clamp(c.col + 1, 0, BOARD_SIZE - 1) }));
        return;
      }
      if (key === 'ArrowUp' || key === 'w' || key === 'W') {
        event.preventDefault();
        setCursor((c) => ({ ...c, row: clamp(c.row - 1, 0, BOARD_SIZE - 1) }));
        return;
      }
      if (key === 'ArrowDown' || key === 's' || key === 'S') {
        event.preventDefault();
        setCursor((c) => ({ ...c, row: clamp(c.row + 1, 0, BOARD_SIZE - 1) }));
        return;
      }

      if (key === 'Enter' || key === ' ') {
        event.preventDefault();
        if (selected === null) return;
        const piece = tray[selected];
        if (!piece) return;
        commitPlace(selected, clamp(cursor.row, 0, BOARD_SIZE - piece.rows), clamp(cursor.col, 0, BOARD_SIZE - piece.cols));
        return;
      }

      if (key === '1' || key === '2' || key === '3') {
        const index = Number(key) - 1;
        if (index < TRAY_SIZE && tray[index]) {
          setSelected(index);
          sfx('tap');
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [commitPlace, cursor, paused, phase, selected, sfx, tray]);

  const onBoardPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (dragging || phase !== 'playing') return;
    const el = boardRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    if (x < 0 || y < 0 || x >= rect.width || y >= rect.height) return;
    const col = clamp(Math.floor((x / rect.width) * BOARD_SIZE), 0, BOARD_SIZE - 1);
    const row = clamp(Math.floor((y / rect.height) * BOARD_SIZE), 0, BOARD_SIZE - 1);
    setCursor((c) => (c.row === row && c.col === col ? c : { row, col }));
  };

  const onBoardClick = (event: ReactMouseEvent<HTMLDivElement>) => {
    if (dragging || phase !== 'playing' || paused) return;
    const el = boardRef.current;
    if (!el || selected === null) return;
    const piece = tray[selected];
    if (!piece) return;
    const rect = el.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    if (x < 0 || y < 0 || x >= rect.width || y >= rect.height) return;
    const col = Math.floor((x / rect.width) * BOARD_SIZE);
    const row = Math.floor((y / rect.height) * BOARD_SIZE);
    commitPlace(selected, clamp(row, 0, BOARD_SIZE - piece.rows), clamp(col, 0, BOARD_SIZE - piece.cols));
  };

  const onTrayPointerDown = (event: ReactPointerEvent<HTMLButtonElement>, index: number) => {
    if (phase !== 'playing' || paused) return;
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    if (!tray[index]) return;
    setSelected(index);
    dragRef.current = { pointerId: event.pointerId, index, startX: event.clientX, startY: event.clientY, moved: false };
    setDragging(true);
    setDragPreview(null);
  };

  const preview = useMemo(() => {
    if (phase !== 'playing') return null;
    let index: number | null = selected;
    let row: number;
    let col: number;
    if (dragPreview) {
      index = dragPreview.index;
      row = dragPreview.row;
      col = dragPreview.col;
    } else if (index !== null && tray[index]) {
      const piece = tray[index];
      if (!piece) return null;
      row = clamp(cursor.row, 0, BOARD_SIZE - piece.rows);
      col = clamp(cursor.col, 0, BOARD_SIZE - piece.cols);
    } else {
      return null;
    }
    const piece = index !== null ? tray[index] : null;
    if (!piece || index === null) return null;
    const valid = canPlace(board, piece, row, col);
    const ghost = absCells(piece, row, col);
    const lineInfo = valid ? previewLines(board, piece, row, col) : null;
    return {
      index,
      piece,
      row,
      col,
      valid,
      ghost: new Set(ghost.map(([r, c]) => `${r}-${c}`)),
      lineRows: new Set(lineInfo?.rows ?? []),
      lineCols: new Set(lineInfo?.cols ?? []),
    };
  }, [board, cursor, dragPreview, phase, selected, tray]);

  const bestScore = progress?.bestScore ?? 0;

  const titleScreen = (
    <div className="game-screen">
      <div className="game-poster title-split blocks-title">
        <div className="title-split__art blocks-title__art" aria-hidden="true">
          <div className="blocks-title__sheet">
            {Array.from({ length: 64 }, (_, i) => {
              const r = Math.floor(i / 8);
              const c = i % 8;
              let tone: string | null = null;
              if (r === 6 && c <= 2) tone = 'coral';
              if (r === 6 && c >= 3 && c <= 5) tone = 'sky';
              if (r === 5 && c >= 2 && c <= 4) tone = 'sage';
              if (r === 4 && c >= 4 && c <= 5) tone = 'honey';
              if (r === 7 && c >= 2 && c <= 4) tone = 'sky';
              if (r === 3 && c === 5) tone = 'coral';
              if (r === 2 && c >= 4 && c <= 6) tone = 'honey';
              if (r === 1 && c >= 5 && c <= 6) tone = 'sage';
              return <span key={i} className={tone ? `is-filled is-${tone}` : ''} />;
            })}
          </div>
          <p className="blocks-title__caption">Three cuts at a time. Nothing wasted.</p>
        </div>

        <div className="title-split__copy">
          <span className="eyebrow">Plate 02 · Puzzle · 1 player</span>
          <h2 className="game-poster__title">
            Paper <em>Blocks</em>
          </h2>
          <p className="game-poster__tagline">Fit the pieces. Sweep the sheet.</p>
          <p className="game-poster__lead">
            Lay cut-paper shapes onto an 8 × 8 sheet of graph paper. Fill a whole row or column and it
            sweeps clean — chain clears on back-to-back placements for a hotter score.
          </p>

          <ol className="game-poster__steps">
            <li>
              <span>01</span> Pick one of three pieces and lay it on the grid.
            </li>
            <li>
              <span>02</span> Fill rows or columns to sweep them. Rows and columns both count.
            </li>
            <li>
              <span>03</span> The round ends when none of your three pieces fit anywhere.
            </li>
          </ol>

          <div className="game-actions">
            <button type="button" className="btn btn--coral btn--lg" onClick={startRound}>
              <Play size={18} fill="currentColor" aria-hidden="true" /> Start folding
            </button>
            <span className="game-note" style={{ marginTop: 0 }}>
              Drag or tap · Arrows + Enter on keyboard
            </span>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="blocks-game">
      {phase === 'title' ? (
        titleScreen
      ) : (
        <>
          <div className="blocks-hud">
            <div className="hud-row">
              <span className="hud-chip hud-chip--accent">
                <span>Score</span> {formatNumber(score)}
              </span>
              <span className="hud-chip">
                <span>Lines</span> {lines}
              </span>
              <span className={`hud-chip ${streak >= 2 ? 'blocks-hud__streak' : ''}`}>
                <span>Streak</span> {streak >= 2 ? `×${streak}` : streak === 1 ? 'Ready' : '—'}
              </span>
              {bestScore > 0 ? (
                <span className="hud-chip blocks-hud__best">
                  <span>Best</span> {formatNumber(bestScore)}
                </span>
              ) : null}
            </div>
          </div>

          <div className="blocks-layout">
            <div className="blocks-board-area">
              <div className="blocks-board-frame">
                <div
                  key={`board-${denied}`}
                  ref={boardRef}
                  className={`blocks-board ${denied > 0 ? 'blocks-board--deny' : ''}`}
                  role="grid"
                  aria-label="8 by 8 paper sheet"
                  onPointerMove={onBoardPointerMove}
                  onClick={onBoardClick}
                >
                  {board.map((rowArr, r) =>
                    rowArr.map((value, c) => {
                      const id = `${r}-${c}`;
                      const ghostHere = preview?.ghost.has(id) ?? false;
                      const ghostValid = preview?.valid ?? false;
                      const ghostColor = preview ? colorOf(preview.piece.color) : undefined;
                      const willClear = ghostValid && (preview?.lineRows.has(r) || preview?.lineCols.has(c));
                      const cursorHere = !dragPreview && preview?.row === r && preview?.col === c;
                      const classes = ['blocks-cell'];
                      if (value !== 0) classes.push('is-filled');
                      if (ghostHere) classes.push(ghostValid ? 'is-ghost' : 'is-ghost-bad');
                      if (willClear && ghostHere) classes.push('is-ghost-clear');
                      if (willClear && !ghostHere && value !== 0) classes.push('is-clearing');
                      if (cursorHere) classes.push('is-cursor');
                      if ((preview?.lineRows.has(r) || preview?.lineCols.has(c)) && ghostValid && !ghostHere) {
                        classes.push('is-line-hint');
                      }
                      const style =
                        value !== 0
                          ? ({ ['--cell-color' as string]: colorOf(value) } as CSSProperties)
                          : ghostHere && ghostValid
                            ? ({ ['--cell-color' as string]: ghostColor } as CSSProperties)
                            : undefined;
                      return <span key={id} className={classes.join(' ')} style={style} role="gridcell" aria-label={value ? 'filled' : 'empty'} />;
                    }),
                  )}
                </div>
                {lastGain ? (
                  <span key={`gain-${lastGain.id}`} className="blocks-gain" aria-hidden="true">
                    +{lastGain.amount}
                  </span>
                ) : null}
              </div>
            </div>

            <aside className="blocks-tray" aria-label="Piece tray">
              <div className="blocks-tray__head">
                <span className="eyebrow eyebrow--plain">Next cuts</span>
                <span className="blocks-tray__hint">Drag onto the sheet, or tap a piece then a square.</span>
              </div>
              <div className="blocks-tray__pieces">
                {tray.map((piece, index) =>
                  piece ? (
                    <button
                      key={piece.key}
                      type="button"
                      className={`tray-piece ${selected === index ? 'is-selected' : ''} ${
                        dragPreview?.index === index ? 'is-dragging' : ''
                      }`}
                      style={{ ['--piece-color' as string]: colorOf(piece.color) } as CSSProperties}
                      aria-label={`${pieceName(piece)}${selected === index ? ', selected' : ''}`}
                      aria-pressed={selected === index}
                      disabled={phase !== 'playing'}
                      onPointerDown={(event) => onTrayPointerDown(event, index)}
                      onClick={() => {
                        setSelected(index);
                        sfx('tap');
                      }}
                    >
                      <PieceMini piece={piece} />
                    </button>
                  ) : (
                    <span key={`gap-${index}`} className="tray-piece tray-piece--empty" aria-hidden="true" />
                  ),
                )}
              </div>
              <p className="blocks-tray__foot">
                <strong>Keys</strong> Arrows move · Enter places · Tab switches piece
              </p>
            </aside>
          </div>

          <p className="sr-only" aria-live="polite">
            {lines} {lines === 1 ? 'line' : 'lines'} cleared. Score {score}.
          </p>

          {phase === 'ended' && result ? (
            <div className="blocks-end" role="dialog" aria-modal="true" aria-labelledby="blocks-end-title">
              <div className="blocks-end__sheet">
                <span className="stamp blocks-end__stamp">{result.newBest ? 'Best' : 'Fin'}</span>
                <span className="eyebrow">No piece fits · Round complete</span>
                <h2 id="blocks-end-title">{result.newBest ? 'A fresh high sheet.' : 'The sheet is full.'}</h2>
                <p>
                  {result.newBest
                    ? 'That is your highest score yet. The tray ran dry of room right at the peak.'
                    : 'Every cut found a home until the paper ran out. A tighter corner next time will push it further.'}
                </p>

                <div className="blocks-end__stats">
                  <div>
                    <span>Score</span>
                    <strong>{formatNumber(result.score)}</strong>
                  </div>
                  <div>
                    <span>Lines</span>
                    <strong>{result.lines}</strong>
                  </div>
                  <div>
                    <span>Best streak</span>
                    <strong>{result.bestStreak}</strong>
                  </div>
                  <div>
                    <span>Pieces</span>
                    <strong>{result.pieces}</strong>
                  </div>
                </div>

                <div className="game-actions game-actions--center">
                  <button type="button" className="btn btn--coral btn--lg" onClick={startRound}>
                    <RotateCcw size={17} aria-hidden="true" /> Fold another sheet
                  </button>
                </div>
                <p className="game-note">Your best score and total lines are saved on this device.</p>
              </div>
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}

import { useCallback, useEffect, useRef, useState } from 'react';
import { Clock3, Layers, Play, RotateCcw } from 'lucide-react';
import { useGame } from '../GameContext';
import { useGameSession } from '../useGameSession';
import type { GameProps } from '../types';
import { formatClock } from '../../lib/format';
import { ANIMALS, AnimalGlyph, type AnimalId } from './AnimalArt';
import {
  MATCH_DIFFICULTIES,
  MATCH_DIFFICULTY_ORDER,
  createDeck,
  ratingMessage,
  scoreMatch,
  type MatchCard,
  type MatchDifficulty,
  type MatchRating,
} from './logic';
import './match.css';

let savedDifficulty: MatchDifficulty = 'classic';

const ANIMAL_NAME: Record<AnimalId, string> = Object.fromEntries(
  ANIMALS.map((a) => [a.id, a.name]),
) as Record<AnimalId, string>;

interface EndResult {
  score: number;
  rating: MatchRating;
  moves: number;
  misses: number;
  seconds: number;
  pairs: number;
}

export default function MatchGame({ autoStart = false }: GameProps) {
  const { phase, paused, sfx, recordScore, setPhase, restart } = useGame();
  useGameSession(phase, paused);

  const [difficulty, setDifficulty] = useState<MatchDifficulty>(savedDifficulty);
  const [cards, setCards] = useState<MatchCard[]>([]);
  const [flipped, setFlipped] = useState<number[]>([]);
  const [checking, setChecking] = useState(false);
  const [moves, setMoves] = useState(0);
  const [misses, setMisses] = useState(0);
  const [matchedCount, setMatchedCount] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const [timerRunning, setTimerRunning] = useState(false);
  const [result, setResult] = useState<EndResult | null>(null);
  const [announcement, setAnnouncement] = useState('');

  const elapsedMsRef = useRef(0);
  const lastTickRef = useRef<number | null>(null);
  const autoStartedRef = useRef(false);

  const config = MATCH_DIFFICULTIES[difficulty];
  const pairs = config.pairs;

  const startRound = useCallback(
    (nextDifficulty: MatchDifficulty) => {
      savedDifficulty = nextDifficulty;
      const nextConfig = MATCH_DIFFICULTIES[nextDifficulty];
      setDifficulty(nextDifficulty);
      setCards(createDeck(nextDifficulty));
      setFlipped([]);
      setChecking(false);
      setMoves(0);
      setMisses(0);
      setMatchedCount(0);
      setElapsed(0);
      setTimerRunning(false);
      setResult(null);
      setAnnouncement('');
      elapsedMsRef.current = 0;
      lastTickRef.current = null;
      void nextConfig;
      setPhase('playing');
      sfx('page');
    },
    [setPhase, sfx],
  );

  // Auto-start when the player restarted from the shell bar or pause sheet.
  useEffect(() => {
    if (!autoStart || autoStartedRef.current) return;
    autoStartedRef.current = true;
    startRound(savedDifficulty);
  }, [autoStart, startRound]);

  // Round clock — pauses freeze both the display and accumulation.
  useEffect(() => {
    if (phase !== 'playing' || paused || !timerRunning) return;
    lastTickRef.current = performance.now();
    const tick = () => {
      const now = performance.now();
      if (lastTickRef.current !== null) elapsedMsRef.current += Math.max(0, now - lastTickRef.current);
      lastTickRef.current = now;
      setElapsed(elapsedMsRef.current / 1000);
    };
    const id = window.setInterval(tick, 200);
    return () => {
      tick();
      window.clearInterval(id);
      lastTickRef.current = null;
    };
  }, [phase, paused, timerRunning]);

  // Resolve a mismatched pair after a beat, unless paused or unmounted.
  useEffect(() => {
    if (!checking || phase !== 'playing' || paused) return;
    const timer = window.setTimeout(() => {
      setFlipped([]);
      setChecking(false);
    }, 780);
    return () => window.clearTimeout(timer);
  }, [checking, phase, paused]);

  const finishRound = useCallback(() => {
    const seconds = Math.max(1, elapsedMsRef.current / 1000);
    const scored = scoreMatch(pairs, moves, seconds);
    const label = `${scored.rating} · ${moves} moves · ${formatClock(seconds)}`;
    sfx(scored.rating === 'C' ? 'lose' : 'win');
    recordScore(scored.score, {
      label,
      extra: {
        lastRating: scored.rating,
        lastPairs: pairs,
        lastMoves: moves,
        lastTime: Math.round(seconds),
      },
      extraDelta: {
        completed: 1,
        ...(misses <= 2 ? { cleanClears: 1 } : {}),
      },
    });
    setResult({
      score: scored.score,
      rating: scored.rating,
      moves,
      misses,
      seconds,
      pairs,
    });
    setPhase('ended');
  }, [misses, moves, pairs, recordScore, setPhase, sfx]);

  // Finish after the last pair has had a moment to settle face-up.
  useEffect(() => {
    if (phase !== 'playing' || paused || pairs === 0 || matchedCount < pairs) return;
    const timer = window.setTimeout(() => finishRound(), 560);
    return () => window.clearTimeout(timer);
  }, [finishRound, matchedCount, pairs, paused, phase]);

  const flipCard = (index: number) => {
    if (phase !== 'playing' || paused || checking) return;
    if (flipped.length >= 2) return;
    const card = cards[index];
    if (!card || card.matched || flipped.includes(index)) return;

    if (!timerRunning) setTimerRunning(true);
    sfx('flip');
    const next = [...flipped, index];

    if (next.length === 1) {
      setFlipped(next);
      setAnnouncement(`${ANIMAL_NAME[card.animal]} turned over.`);
      return;
    }

    const first = cards[next[0]];
    const second = cards[next[1]];
    const nextMoves = moves + 1;
    setMoves(nextMoves);

    if (first.animal === second.animal) {
      const name = ANIMAL_NAME[first.animal];
      setCards((prev) =>
        prev.map((c, i) => (i === next[0] || i === next[1] ? { ...c, matched: true } : c)),
      );
      setFlipped([]);
      setMatchedCount((count) => count + 1);
      setAnnouncement(`Matched pair: ${name}.`);
      sfx('match');
    } else {
      setFlipped(next);
      setChecking(true);
      setMisses((count) => count + 1);
      setAnnouncement(`No match. ${ANIMAL_NAME[first.animal]} and ${ANIMAL_NAME[second.animal]}.`);
      sfx('wrong');
    }
  };

  const titleScreen = (
    <div className="game-screen match-title">
      <div className="game-poster title-split">
        <div className="title-split__art">
          <div className="match-title__fan" aria-hidden="true">
            <div className="match-title__card match-title__card--c">
              <AnimalGlyph id="frog" />
            </div>
            <div className="match-title__card match-title__card--b">
              <AnimalGlyph id="crane" />
            </div>
            <div className="match-title__card match-title__card--a">
              <AnimalGlyph id="fox" />
            </div>
          </div>
          <p className="match-title__caption">Twelve folded animals, one very good memory.</p>
        </div>

        <div className="title-split__copy">
          <span className="eyebrow">Plate 01 · Puzzle · 1 player</span>
          <h2 className="game-poster__title">
            Paper <em>Match</em>
          </h2>
          <p className="game-poster__tagline">A folded zoo, face down.</p>
          <p className="game-poster__lead">
            Turn over the menagerie two at a time and reunite every pair. Fewer misses and a quicker
            eye earn a finer ink stamp.
          </p>

          <div className="match-difficulty-block">
            <span className="eyebrow eyebrow--plain" style={{ fontSize: '0.62rem' }}>
              Choose a table
            </span>
            <div className="game-difficulty" role="group" aria-label="Table size">
              {MATCH_DIFFICULTY_ORDER.map((id) => {
                const item = MATCH_DIFFICULTIES[id];
                return (
                  <button
                    key={id}
                    type="button"
                    className="game-difficulty__btn"
                    aria-pressed={difficulty === id}
                    onClick={() => {
                      setDifficulty(id);
                      sfx('tap');
                    }}
                  >
                    <span className="game-difficulty__label">{item.label}</span>
                    <span className="game-difficulty__hint">{item.hint}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <ol className="game-poster__steps">
            <li>
              <span>01</span> Flip two cards. A matching pair stays face up.
            </li>
            <li>
              <span>02</span> A miss turns both cards back — remember where they live.
            </li>
            <li>
              <span>03</span> Clear the table in as few moves as you can for an S stamp.
            </li>
          </ol>

          <div className="game-actions">
            <button type="button" className="btn btn--coral btn--lg" onClick={() => startRound(difficulty)}>
              <Play size={18} fill="currentColor" aria-hidden="true" /> Deal the cards
            </button>
            <span className="game-note" style={{ marginTop: 0 }}>
              Keyboard: Tab + Enter · Touch: tap
            </span>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div className={`match-game match-game--${difficulty}`}>
      {phase === 'title' ? (
        titleScreen
      ) : (
        <>
          <div className="match-hud">
            <div className="hud-row">
              <span className="hud-chip">
                <span>Moves</span> {moves}
              </span>
              <span className="hud-chip">
                <span>Pairs</span> {matchedCount} / {pairs}
              </span>
              <span className="hud-chip hud-chip--accent" aria-label={`Time ${formatClock(elapsed)}`}>
                <Clock3 size={13} aria-hidden="true" /> {formatClock(elapsed)}
              </span>
              <span className="hud-chip match-hud__size">
                <Layers size={13} aria-hidden="true" /> {config.label} · {config.cols} × {config.rows}
              </span>
            </div>
          </div>

          <div className="match-board-wrap">
            <div
              className={`match-board ${difficulty === 'cabinet' ? 'match-board--cabinet' : ''}`}
              style={{ ['--cols' as string]: config.cols }}
              role="group"
              aria-label={`Card table, ${pairs} pairs`}
            >
              {cards.map((card, index) => {
                const faceUp = card.matched || flipped.includes(index);
                const state = card.matched ? 'matched' : faceUp ? 'flipped' : 'hidden';
                return (
                  <button
                    key={card.uid}
                    type="button"
                    className="match-card"
                    data-state={state}
                    data-animal={card.animal}
                    aria-label={
                      card.matched
                        ? `${ANIMAL_NAME[card.animal]}, matched`
                        : faceUp
                          ? ANIMAL_NAME[card.animal]
                          : `Face-down card ${index + 1}`
                    }
                    aria-pressed={faceUp}
                    disabled={card.matched || checking || (paused && phase === 'playing')}
                    onClick={() => flipCard(index)}
                  >
                    <span className="match-card__inner">
                      <span className="match-card__face match-card__face--back">
                        <span className="match-card__back-frame">
                          <svg viewBox="0 0 40 40" aria-hidden="true">
                            <polygon points="5,26 18,12 28,20 15,34" fill="currentColor" opacity="0.9" />
                            <polygon points="18,12 28,4 33,21 28,20" fill="currentColor" opacity="0.5" />
                            <polygon points="28,20 34,17 32,27 26,28" fill="currentColor" opacity="0.75" />
                          </svg>
                        </span>
                        <span className="match-card__back-mark">PP</span>
                      </span>
                      <span className="match-card__face match-card__face--front">
                        <span className="match-card__animal">
                          <AnimalGlyph id={card.animal} />
                        </span>
                        <span className="match-card__name">{ANIMAL_NAME[card.animal]}</span>
                        {card.matched ? (
                          <span className="match-card__tick" aria-hidden="true">
                            ✓
                          </span>
                        ) : null}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <p className="sr-only" aria-live="polite">
            {announcement}
          </p>

          {phase === 'ended' && result ? (
            <div className="match-end" role="dialog" aria-modal="true" aria-labelledby="match-end-title">
              <div className="match-end__sheet">
                <span className="stamp match-end__stamp" data-rating={result.rating}>
                  {result.rating}
                </span>
                <span className="eyebrow">Table cleared · {MATCH_DIFFICULTIES[difficulty].label}</span>
                <h2 id="match-end-title">{ratingMessage(result.rating).title}</h2>
                <p>{ratingMessage(result.rating).line}</p>

                <div className="match-end__stats">
                  <div>
                    <span>Moves</span>
                    <strong>{result.moves}</strong>
                  </div>
                  <div>
                    <span>Time</span>
                    <strong>{formatClock(result.seconds)}</strong>
                  </div>
                  <div>
                    <span>Misses</span>
                    <strong>{result.misses}</strong>
                  </div>
                  <div>
                    <span>Score</span>
                    <strong>{result.score}</strong>
                  </div>
                </div>

                <div className="game-actions game-actions--center">
                  <button type="button" className="btn btn--coral btn--lg" onClick={restart}>
                    <RotateCcw size={17} aria-hidden="true" /> Play again
                  </button>
                </div>
                <p className="game-note">Same table size · Your best stamp is saved automatically.</p>
              </div>
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}

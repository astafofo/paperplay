import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { ArrowLeft, ArrowRight, Flag, Play, RotateCcw } from 'lucide-react';
import { useGame } from '../GameContext';
import { useGameSession } from '../useGameSession';
import { isTypingTarget, type GameProps } from '../types';
import { useGameProgress } from '../../lib/store';
import { formatNumber } from '../../lib/format';
import { GameArtwork } from '../../components/GameArtwork';
import { readPalette, syncCanvas, type CanvasPalette } from '../canvas';
import {
  GOLF_HOLES,
  GOLF_TOTAL_PAR,
  MAX_STROKES,
  PHYSICS_DT,
  aimFromDrag,
  formatGolfLabel,
  formatToPar,
  holePoints,
  holeScoreName,
  launchBall,
  roundToPar,
  stepBall,
  summarizeRound,
  type GolfRoundSummary,
} from './logic';
import {
  BANNER_SECONDS,
  createRun,
  drawGolf,
  fieldView,
  loadHole,
  powerFromClock,
  spawnConfetti,
  spawnRing,
  spawnSplash,
  updateFx,
  type GolfBanner,
  type GolfRun,
  type LocalPhase,
} from './render';
import './golf.css';

const WATER_RESET_SECONDS = 0.62;
const SUNK_DELAY = 1.05;
const AIM_KEY_SPEED = 1.65;
const MIN_SHOT_POWER = 0.06;
const HOLE_COUNT = GOLF_HOLES.length;

interface HudState {
  holeIndex: number;
  strokes: number;
  results: Array<number | undefined>;
  phase: LocalPhase;
  power: number;
  banner: GolfBanner | null;
}

const INITIAL_HUD: HudState = {
  holeIndex: 0,
  strokes: 0,
  results: [],
  phase: 'aim',
  power: 0,
  banner: null,
};

type GolfSummary = GolfRoundSummary & { newBest: boolean };

function fieldPoint(canvas: HTMLCanvasElement, clientX: number, clientY: number): { x: number; y: number } {
  const rect = canvas.getBoundingClientRect();
  const view = fieldView(rect.width, rect.height);
  return {
    x: (clientX - rect.left - view.ox) / view.scale,
    y: (clientY - rect.top - view.oy) / view.scale,
  };
}

export default function GolfGame({ autoStart = false }: GameProps) {
  const { phase, paused, sfx, recordScore, setPhase, reducedMotion } = useGame();
  const progress = useGameProgress('golf');
  useGameSession(phase, paused);

  const [hud, setHud] = useState<HudState>(INITIAL_HUD);
  const [result, setResult] = useState<GolfSummary | null>(null);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const runRef = useRef<GolfRun | null>(null);
  const palRef = useRef<CanvasPalette>(readPalette());
  const progressRef = useRef(progress);
  const sfxRef = useRef(sfx);
  const aimHeldRef = useRef(0);
  const autoStartedRef = useRef(false);

  useEffect(() => {
    progressRef.current = progress;
  }, [progress]);

  useEffect(() => {
    sfxRef.current = sfx;
  }, [sfx]);

  const startRound = useCallback(() => {
    runRef.current = createRun();
    aimHeldRef.current = 0;
    palRef.current = readPalette();
    setResult(null);
    setHud({ ...INITIAL_HUD, results: [] });
    setPhase('playing');
    sfx('page');
  }, [setPhase, sfx]);

  useEffect(() => {
    if (!autoStart || autoStartedRef.current) return;
    autoStartedRef.current = true;
    startRound();
  }, [autoStart, startRound]);

  const launch = useCallback((run: GolfRun) => {
    if (run.phase !== 'aim' || run.power < MIN_SHOT_POWER) {
      run.power = 0;
      run.chargeClock = 0;
      return;
    }
    launchBall(run.ball, run.aimAngle, run.power);
    run.strokes += 1;
    run.phase = 'rolling';
    run.acc = 0;
    run.timer = 0;
    run.power = 0;
    run.charging = false;
    run.chargeClock = 0;
    run.drag = null;
    sfxRef.current('swing');
  }, []);

  const beginCharge = useCallback((run: GolfRun) => {
    if (run.phase !== 'aim' || run.charging || run.drag !== null) return;
    run.charging = true;
    run.chargeClock = 0;
    run.power = 0;
  }, []);

  const releaseCharge = useCallback(
    (run: GolfRun) => {
      if (!run.charging) return;
      run.charging = false;
      if (run.phase === 'aim') launch(run);
      else {
        run.power = 0;
        run.chargeClock = 0;
      }
    },
    [launch],
  );

  const cancelCharge = useCallback((run: GolfRun) => {
    run.charging = false;
    run.chargeClock = 0;
    run.power = 0;
  }, []);

  /* ————————————————————————— Main loop ————————————————————————— */

  useEffect(() => {
    if (phase !== 'playing' || paused) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    if (!runRef.current) runRef.current = createRun();

    let raf = 0;
    let last = performance.now();
    let disposed = false;
    let reported = false;

    const finalizeRound = (run: GolfRun) => {
      if (reported) return;
      reported = true;
      const strokes = GOLF_HOLES.map((_, i) => run.results[i] ?? 0);
      const picked = GOLF_HOLES.map((_, i) => Boolean(run.pickedUp[i]));
      const summary = summarizeRound(strokes, picked);
      const prev = progressRef.current;
      const prevExtra = prev?.extra ?? {};
      const prevBestToPar = typeof prevExtra.bestToPar === 'number' ? prevExtra.bestToPar : summary.toPar;
      const prevBestStrokes = typeof prevExtra.bestStrokes === 'number' ? prevExtra.bestStrokes : summary.strokes;
      const newBest = summary.score > (prev?.bestScore ?? 0);
      recordScore(summary.score, {
        label: formatGolfLabel(summary.score, summary.toPar, summary.strokes),
        extra: {
          bestToPar: Math.min(prevBestToPar, summary.toPar),
          bestStrokes: Math.min(prevBestStrokes, summary.strokes),
        },
        extraDelta: {
          rounds: 1,
          aces: summary.aces,
          goodRounds: summary.toPar <= 0 ? 1 : 0,
        },
      });
      setResult({ ...summary, newBest });
      setPhase('ended');
    };

    const completeHole = (run: GolfRun, picked: boolean) => {
      const hole = GOLF_HOLES[run.holeIndex];
      const strokes = picked ? MAX_STROKES : run.strokes;
      run.results[run.holeIndex] = strokes;
      run.pickedUp[run.holeIndex] = picked;
      run.strokes = strokes;
      run.phase = 'banner';
      run.timer = 0;
      run.power = 0;
      run.charging = false;
      run.chargeClock = 0;
      run.drag = null;
      run.skipBanner = false;
      run.banner = {
        holeIndex: run.holeIndex,
        strokes,
        points: holePoints(strokes, hole.par),
        label: holeScoreName(strokes, hole.par, picked),
        toPar: roundToPar(run.results),
        picked,
        ace: strokes === 1 && !picked,
      };
      sfxRef.current(picked ? 'lose' : strokes <= hole.par ? 'win' : 'clear');
    };

    const stepPhysics = (run: GolfRun) => {
      const hole = GOLF_HOLES[run.holeIndex];
      const ev = stepBall(run.ball, hole, PHYSICS_DT);
      if (ev.wall || ev.rim) {
        if (run.wallCooldown <= 0) {
          sfxRef.current(ev.rim ? 'tick' : 'tap');
          run.wallCooldown = 0.12;
        }
        if (ev.rim) spawnRing(run, hole.cup.x, hole.cup.y, palRef.current.coral, 8, 72, 0.36);
      }
      if (ev.water) {
        spawnSplash(run, run.ball.x, run.ball.y, palRef.current);
        sfxRef.current('drop');
        run.phase = 'water';
        run.timer = 0;
        run.charging = false;
        run.chargeClock = 0;
        run.power = 0;
        run.drag = null;
        return;
      }
      if (ev.sunk) {
        spawnConfetti(run, hole.cup.x, hole.cup.y, palRef.current);
        sfxRef.current('pocket');
        run.phase = 'sunk';
        run.timer = 0;
        run.sinkT = 0;
        run.charging = false;
        run.chargeClock = 0;
        run.power = 0;
        run.drag = null;
        return;
      }
      if (run.ball.vx === 0 && run.ball.vy === 0) {
        run.ball.lastSafeX = run.ball.x;
        run.ball.lastSafeY = run.ball.y;
        if (run.strokes >= MAX_STROKES) {
          completeHole(run, true);
        } else {
          run.phase = 'aim';
          run.power = 0;
          run.chargeClock = 0;
          run.acc = 0;
        }
      }
    };

    const frame = (now: number) => {
      if (disposed) return;
      const run = runRef.current;
      if (!run) return;
      const dt = Math.min(0.04, Math.max(0.001, (now - last) / 1000));
      last = now;
      const { w: W, h: H } = syncCanvas(canvas, ctx);
      run.time += dt;
      run.wallCooldown = Math.max(0, run.wallCooldown - dt);

      if (run.phase === 'aim') {
        if (run.charging) {
          run.chargeClock += dt;
          run.power = powerFromClock(run.chargeClock);
        } else if (!run.drag) {
          run.power = 0;
        }
        const held = aimHeldRef.current;
        if (held !== 0 && !run.drag && !run.charging) {
          run.aimAngle += held * AIM_KEY_SPEED * dt;
          if (run.aimAngle > Math.PI) run.aimAngle -= Math.PI * 2;
          else if (run.aimAngle < -Math.PI) run.aimAngle += Math.PI * 2;
        }
      } else if (run.phase === 'rolling') {
        run.acc += dt;
        let guard = 0;
        while (run.acc >= PHYSICS_DT && run.phase === 'rolling' && guard < 14) {
          run.acc -= PHYSICS_DT;
          guard += 1;
          stepPhysics(run);
        }
        if (guard >= 14) run.acc = 0;
      } else if (run.phase === 'water') {
        run.timer += dt;
        if (run.timer >= WATER_RESET_SECONDS) {
          if (run.strokes >= MAX_STROKES) {
            completeHole(run, true);
          } else {
            run.strokes += 1;
            if (run.strokes >= MAX_STROKES) {
              completeHole(run, true);
            } else {
              const hole = GOLF_HOLES[run.holeIndex];
              run.ball.x = run.ball.lastSafeX;
              run.ball.y = run.ball.lastSafeY;
              run.ball.vx = 0;
              run.ball.vy = 0;
              run.aimAngle = Math.atan2(hole.cup.y - run.ball.y, hole.cup.x - run.ball.x);
              run.phase = 'aim';
              run.power = 0;
              run.charging = false;
              run.chargeClock = 0;
              run.acc = 0;
              run.timer = 0;
              sfxRef.current('page');
            }
          }
        }
      } else if (run.phase === 'sunk') {
        run.timer += dt;
        run.sinkT += dt;
        if (run.timer >= SUNK_DELAY) completeHole(run, false);
      } else if (run.phase === 'banner') {
        run.timer += dt;
        if (run.skipBanner || run.timer >= BANNER_SECONDS) {
          if (run.holeIndex >= HOLE_COUNT - 1) {
            finalizeRound(run);
          } else {
            loadHole(run, run.holeIndex + 1);
            sfxRef.current('page');
          }
        }
      }

      updateFx(run, dt);
      drawGolf(ctx, run, W, H, palRef.current, reducedMotion, fieldView(W, H));

      const power = Math.round(run.power * 100) / 100;
      setHud((prev) => {
        const sameResults =
          prev.results.length === run.results.length && prev.results.every((v, i) => v === run.results[i]);
        if (
          prev.holeIndex === run.holeIndex &&
          prev.strokes === run.strokes &&
          prev.phase === run.phase &&
          prev.power === power &&
          prev.banner === run.banner &&
          sameResults
        ) {
          return prev;
        }
        return {
          holeIndex: run.holeIndex,
          strokes: run.strokes,
          results: run.results.slice(),
          phase: run.phase,
          power,
          banner: run.banner,
        };
      });
      raf = requestAnimationFrame(frame);
    };

    raf = requestAnimationFrame(frame);
    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
      const run = runRef.current;
      if (run) {
        run.charging = false;
        run.chargeClock = 0;
        run.power = 0;
        run.drag = null;
      }
      aimHeldRef.current = 0;
    };
  }, [paused, phase, recordScore, reducedMotion, setPhase]);

  /* ————————————————————————— Keyboard ————————————————————————— */

  useEffect(() => {
    if (phase !== 'playing' || paused) return;
    const isLeft = (code: string) => code === 'ArrowLeft' || code === 'KeyA';
    const isRight = (code: string) => code === 'ArrowRight' || code === 'KeyD';

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return;
      if (isTypingTarget(event.target)) return;
      const run = runRef.current;
      if (!run || run.phase !== 'aim') return;
      if (isLeft(event.code)) {
        event.preventDefault();
        if (!event.repeat) aimHeldRef.current = -1;
      } else if (isRight(event.code)) {
        event.preventDefault();
        if (!event.repeat) aimHeldRef.current = 1;
      } else if (event.code === 'Space') {
        event.preventDefault();
        if (!event.repeat) beginCharge(run);
      }
    };

    const onKeyUp = (event: KeyboardEvent) => {
      const run = runRef.current;
      if (!run) return;
      if (isLeft(event.code)) {
        if (aimHeldRef.current === -1) aimHeldRef.current = 0;
      } else if (isRight(event.code)) {
        if (aimHeldRef.current === 1) aimHeldRef.current = 0;
      } else if (event.code === 'Space' && run.charging) {
        event.preventDefault();
        releaseCharge(run);
      }
    };

    const onBlur = () => {
      aimHeldRef.current = 0;
      const run = runRef.current;
      if (run?.charging) {
        run.charging = false;
        run.chargeClock = 0;
        run.power = 0;
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      aimHeldRef.current = 0;
    };
  }, [beginCharge, paused, phase, releaseCharge]);

  /* ————————————————————————— Pointer input ————————————————————————— */

  const canControl = phase === 'playing' && !paused;

  const updateDrag = (run: GolfRun, x: number, y: number) => {
    const aim = aimFromDrag({ x: run.ball.x, y: run.ball.y }, { x, y }, run.aimAngle);
    run.aimAngle = aim.angle;
    run.power = aim.power;
  };

  const onCanvasPointerDown = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!canControl) return;
    const run = runRef.current;
    if (!run || run.phase !== 'aim' || run.charging || run.drag) return;
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    const p = fieldPoint(event.currentTarget, event.clientX, event.clientY);
    event.preventDefault();
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // Pointer capture is best-effort.
    }
    run.drag = { pointerId: event.pointerId };
    run.charging = false;
    run.chargeClock = 0;
    updateDrag(run, p.x, p.y);
  };

  const onCanvasPointerMove = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    const run = runRef.current;
    if (!run || !run.drag || run.drag.pointerId !== event.pointerId) return;
    const p = fieldPoint(event.currentTarget, event.clientX, event.clientY);
    updateDrag(run, p.x, p.y);
  };

  const onCanvasPointerUp = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    const run = runRef.current;
    if (!run || !run.drag || run.drag.pointerId !== event.pointerId) return;
    run.drag = null;
    if (run.phase === 'aim' && canControl) launch(run);
    else {
      run.power = 0;
      run.chargeClock = 0;
    }
  };

  const onCanvasPointerCancel = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    const run = runRef.current;
    if (!run || !run.drag || run.drag.pointerId !== event.pointerId) return;
    run.drag = null;
    run.power = 0;
    run.chargeClock = 0;
  };

  const aimStart = (dir: number, event: ReactPointerEvent<HTMLButtonElement>) => {
    if (!canControl) return;
    const run = runRef.current;
    if (!run || run.phase !== 'aim' || run.charging) return;
    event.preventDefault();
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // Pointer capture is best-effort.
    }
    aimHeldRef.current = dir;
  };

  const aimUp = () => {
    aimHeldRef.current = 0;
  };

  const chargeDown = (event: ReactPointerEvent<HTMLButtonElement>) => {
    if (!canControl) return;
    const run = runRef.current;
    if (!run || run.phase !== 'aim' || run.charging) return;
    event.preventDefault();
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // Pointer capture is best-effort.
    }
    aimHeldRef.current = 0;
    beginCharge(run);
  };

  const chargeUp = () => {
    const run = runRef.current;
    if (run && canControl) releaseCharge(run);
  };

  const chargeCancel = () => {
    const run = runRef.current;
    if (run) cancelCharge(run);
  };

  const skipBanner = () => {
    const run = runRef.current;
    if (run && run.phase === 'banner') run.skipBanner = true;
  };

  /* ————————————————————————— Derived view state ————————————————————————— */

  const hole = GOLF_HOLES[hud.holeIndex];
  const powerPct = Math.round(hud.power * 100);
  const completedToPar = roundToPar(hud.results);
  const liveToPar =
    completedToPar +
    (hud.results[hud.holeIndex] === undefined && hud.strokes > 0
      ? hud.strokes - hole.par
      : 0);
  const canShoot = hud.phase === 'aim';
  const bestScore = progress?.bestScore ?? 0;
  const rawBestToPar = progress?.extra.bestToPar;
  const bestToPar = typeof rawBestToPar === 'number' ? rawBestToPar : null;

  let statusText = 'Aim & power';
  if (hud.phase === 'aim' && hud.power > 0) statusText = 'Release to putt';
  else if (hud.phase === 'rolling') statusText = 'Rolling…';
  else if (hud.phase === 'water') statusText = 'Pond — penalty stroke';
  else if (hud.phase === 'sunk') statusText = 'In the cup!';
  else if (hud.phase === 'banner') statusText = 'Hole complete';

  const cellTone = (score: number | undefined, par: number): string => {
    if (score === undefined) return '';
    if (score < par) return ' is-under';
    if (score > par) return ' is-over';
    return ' is-even';
  };

  const titleScreen = (
    <div className="game-screen">
      <div className="game-poster title-split golf-title">
        <div className="title-split__art art-leaf golf-title__leaf">
          <div className="art-leaf__scene">
            <GameArtwork id="golf" />
          </div>
          <div className="art-leaf__body">
            <p className="art-leaf__caption">Six holes, one sheet, and a ball that never leaves the table.</p>
            <div className="art-leaf__chips">
              <span>Six handcrafted holes</span>
              <span>Slingshot putting</span>
              <span>Par 20</span>
            </div>
          </div>
        </div>

        <div className="title-split__copy">
          <span className="eyebrow">Plate 08 · Strategy · 1 player</span>
          <h2 className="game-poster__title">
            Paper <em>Golf</em>
          </h2>
          <p className="game-poster__tagline">Six little courses on one big sheet.</p>
          <p className="game-poster__lead">
            Putt a folded paper ball across six hand-built tabletop holes. Bend around folded walls, steer
            clear of paper ponds, and let sandpaper take the pace off your putt before the ball reaches the
            flag.
          </p>

          <ol className="game-poster__steps">
            <li>
              <span>01</span> Drag back from the ball and release to putt. On a keyboard, aim with ← → and hold
              Space until the power meter reaches the strength you want.
            </li>
            <li>
              <span>02</span> Folded walls bounce the ball, sandpaper slows it down, and a pond costs one penalty
              stroke and returns you to your last safe spot.
            </li>
            <li>
              <span>03</span> Sink each hole in as few strokes as you can. Par is {GOLF_TOTAL_PAR} across the
              card; birdies, eagles and aces pay extra points.
            </li>
          </ol>

          <div className="game-actions">
            <button type="button" className="btn btn--coral btn--lg" onClick={startRound}>
              <Play size={18} fill="currentColor" aria-hidden="true" /> Tee off on hole 1
            </button>
            <span className="game-note" style={{ marginTop: 0 }}>
              {bestScore > 0
                ? `Best round: ${formatNumber(bestScore)} pts${bestToPar !== null ? ` · ${formatToPar(bestToPar)}` : ''}`
                : 'Keyboard: ← → aim · hold Space · Touch: drag back and release'}
            </span>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="golf-game" data-accent="sage">
      {phase === 'title' ? (
        titleScreen
      ) : (
        <>
          <canvas
            ref={canvasRef}
            className="golf-canvas"
            aria-label={`Paper Golf, hole ${hud.holeIndex + 1} of ${HOLE_COUNT}: ${hole.name}. Par ${hole.par}. Drag back from the ball and release to putt, or hold Space to charge.`}
            onPointerDown={onCanvasPointerDown}
            onPointerMove={onCanvasPointerMove}
            onPointerUp={onCanvasPointerUp}
            onPointerCancel={onCanvasPointerCancel}
          />

          <div className="golf-hud">
            <div className="golf-hud__main">
              <div className="golf-hud__title">
                <span className="eyebrow">
                  Hole {hud.holeIndex + 1} / {HOLE_COUNT} · Par {hole.par}
                </span>
                <strong>{hole.name}</strong>
              </div>
              <div className="golf-hud__stats">
                <span className="golf-stat">
                  <span>Strokes</span>
                  <strong>{hud.strokes}</strong>
                </span>
                <span className="golf-stat">
                  <span>To par</span>
                  <strong>{formatToPar(liveToPar)}</strong>
                </span>
              </div>
            </div>

            <div className="golf-scorecard" aria-label="Round scorecard">
              {GOLF_HOLES.map((h, i) => {
                const score = hud.results[i];
                const current = i === hud.holeIndex && hud.results[i] === undefined;
                return (
                  <div
                    key={h.id}
                    className={`golf-card__cell${current ? ' is-current' : ''}${cellTone(score, h.par)}`}
                    title={`Hole ${i + 1}, ${h.name}: par ${h.par}${score !== undefined ? `, ${score} strokes` : ''}`}
                  >
                    <span className="golf-card__hole">{i + 1}</span>
                    <strong>{score ?? '·'}</strong>
                    <em>{score === undefined ? `par ${h.par}` : formatToPar(score - h.par)}</em>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="golf-controls" role="group" aria-label="Putting controls">
            <div className="golf-aim">
              <button
                type="button"
                className="golf-ctl"
                aria-label="Aim left"
                title="Aim left (←)"
                disabled={!canShoot}
                onPointerDown={(event) => aimStart(-1, event)}
                onPointerUp={aimUp}
                onPointerCancel={aimUp}
                onLostPointerCapture={aimUp}
              >
                <ArrowLeft size={19} aria-hidden="true" />
              </button>
              <button
                type="button"
                className="golf-ctl"
                aria-label="Aim right"
                title="Aim right (→)"
                disabled={!canShoot}
                onPointerDown={(event) => aimStart(1, event)}
                onPointerUp={aimUp}
                onPointerCancel={aimUp}
                onLostPointerCapture={aimUp}
              >
                <ArrowRight size={19} aria-hidden="true" />
              </button>
            </div>

            <div className="golf-power">
              <div className="golf-power__row">
                <span>{statusText}</span>
                <strong>{powerPct}%</strong>
              </div>
              <div className="golf-power__track" aria-hidden="true">
                <span
                  className={powerPct > 82 ? 'is-hot' : undefined}
                  style={{ width: `${powerPct}%` }}
                />
              </div>
              <span className="golf-power__hint">{hole.hint}</span>
            </div>

            <button
              type="button"
              className="golf-putt"
              disabled={!canShoot}
              aria-label="Hold to charge the putt, release to swing"
              title="Hold to charge, release to putt (Space)"
              onPointerDown={chargeDown}
              onPointerUp={chargeUp}
              onPointerCancel={chargeCancel}
              onLostPointerCapture={chargeCancel}
            >
              <Flag size={17} aria-hidden="true" /> Hold to putt
            </button>
          </div>

          <p className="sr-only" aria-live="polite">
            Hole {hud.holeIndex + 1}, {hole.name}, par {hole.par}. {hud.strokes} strokes, {formatToPar(liveToPar)} for
            the round. {statusText}.
          </p>

          {hud.banner && phase === 'playing' ? (
            <div className="golf-banner" role="status" aria-live="polite">
              <div className="golf-banner__sheet">
                <span className="golf-banner__badge">{hud.banner.label}</span>
                <div className="golf-banner__text">
                  <strong>{GOLF_HOLES[hud.banner.holeIndex].name}</strong>
                  <span>
                    {hud.banner.strokes} {hud.banner.strokes === 1 ? 'stroke' : 'strokes'} · Round{' '}
                    {formatToPar(hud.banner.toPar)} · +{hud.banner.points} pts
                  </span>
                </div>
                <button
                  type="button"
                  className="golf-banner__next"
                  onClick={skipBanner}
                  aria-label={
                    hud.banner.holeIndex >= HOLE_COUNT - 1
                      ? 'See the round scorecard'
                      : `Continue to hole ${hud.banner.holeIndex + 2}`
                  }
                >
                  {hud.banner.holeIndex >= HOLE_COUNT - 1 ? 'Card' : 'Next'}
                  <ArrowRight size={15} aria-hidden="true" />
                </button>
              </div>
            </div>
          ) : null}

          {phase === 'ended' && result ? (
            <div className="game-end" role="dialog" aria-modal="true" aria-labelledby="golf-end-title">
              <div className="game-end__sheet">
                <span className="stamp game-end__stamp">{result.stamp}</span>
                <span className="eyebrow">{result.eyebrow}</span>
                <h2 id="golf-end-title">{result.title}</h2>
                <p className="game-end__lead">{result.lead}</p>
                <div className="game-end__stats">
                  <div className="game-end__stat">
                    <span>Points</span>
                    <strong>{formatNumber(result.score)}</strong>
                  </div>
                  <div className="game-end__stat">
                    <span>To par</span>
                    <strong>{formatToPar(result.toPar)}</strong>
                  </div>
                  <div className="game-end__stat">
                    <span>Strokes</span>
                    <strong>{result.strokes}</strong>
                  </div>
                </div>

                <div className="golf-endcard" aria-label="Six-hole scorecard">
                  {GOLF_HOLES.map((h, i) => {
                    const score = hud.results[i];
                    return (
                      <div
                        key={h.id}
                        className={`golf-endcard__cell${cellTone(score, h.par)}`}
                        title={`${h.name}: par ${h.par}`}
                      >
                        <span>Hole {i + 1}</span>
                        <strong>{score ?? '·'}</strong>
                        <em>{score === undefined ? `par ${h.par}` : formatToPar(score - h.par)}</em>
                      </div>
                    );
                  })}
                </div>

                <div className="game-actions game-actions--center">
                  <button type="button" className="btn btn--coral btn--lg" onClick={startRound}>
                    <RotateCcw size={17} aria-hidden="true" /> Play the card again
                  </button>
                </div>
                <p className="game-end__note">
                  {result.newBest
                    ? 'A new best round is folded into your folio.'
                    : `Par for the card is ${GOLF_TOTAL_PAR} strokes · Best round ${formatNumber(Math.max(bestScore, result.score))} pts`}
                </p>
              </div>
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}

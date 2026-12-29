# PaperPlay — Development Status

_Last updated: 2026-12-29_

All eight games, the shared platform, progression, documentation and production verification are complete. Publishing to GitHub and Vercel is tracked at the bottom of this file.

## Milestones

| Milestone | Status | Notes |
| --- | --- | --- |
| A — Architecture, design system, homepage | Done | Vite + React 19 + TypeScript strict; tokens, paper textures, wordmark, animated origami hero, featured game, filterable gallery, folio page, game shell, error boundary |
| B — Paper Match, Paper Blocks | Done | Match: 12 origami animals, 3 difficulties, S–C rating. Blocks: 8×8 sheet, row+column sweeps, combos, pointer/keyboard controls |
| C — Paper Dash, Paper Flight | Done | Canvas runners/gliders with parallax paper worlds, adaptive DPR, scaling pace, pause-safe loops |
| D — Paper Maze, Paper Stack | Done | Maze: 3 difficulties × 3 procedural gardens, stars, timer, swipe/pad/keyboard. Stack: Matter.js crane tower with sway, five piece kinds, clean-landing scoring, topple detection |
| E — Paper Chess, Paper Golf | Done | Chess: chess.js rules, local 2P + 3 AI levels, undo/history/promotion/draw detection. Golf: 6 handcrafted holes, slingshot + power-meter putting, deterministic physics, sand/water/wall hazards, par 20 card |
| F — Progression, achievements, personalization | Done | 23 achievements, 6 themes, bests/labels, recents, favourites, stats, active time, validated export/import, reset, toasts |
| G — Refinement, performance, accessibility | Done | Lazy game chunks, DPR cap 2, listener/RAF/audio cleanup, focus-trapped dialogs, reduced-motion paths, mobile/landscape layouts verified |
| H — Verification and deployment | Done | All checks and browser tests passed; docs complete; GitHub repository public; Vercel production deployment live at https://paperplay-delta.vercel.app |

## Environment

- Node v24.16.0, npm 11.13.0, git 2.54.0, gh 2.99.0.
- GitHub authenticated as `astafofo`; target repository `astafofo/paperplay`.
- Bundle notes: initial shell + React vendor ≈ 96 kB gzip; each game is its own lazy chunk; Matter.js and chess.js load only with their games. Fonts are bundled locally (Fraunces + DM Sans variable); zero external network requests at runtime.

## Verification log

### Automated checks (final run)

| Check | Result |
| --- | --- |
| `npm run typecheck` | Passed, 0 errors |
| `npm run lint` | Passed, 0 errors, 2 fast-refresh warnings (`GameContext.tsx`, `match/AnimalArt.tsx`) |
| `npm run test` | Passed: 10 files, 273 tests (store 46, achievements 36, match 21, blocks 28, dash 26, flight 18, maze 49, stack 19, chess 13, golf 17) |
| `npm run build` | Passed, built in ~12.8 s into `dist/` |

### Browser smoke checks (Playwright driving system Chrome)

Run against the dev server (`http://127.0.0.1:5173`) and repeated against the production preview (`http://127.0.0.1:4173`).

- **Home:** h1, 8 gallery cards, category filter counts All 8 / Puzzle 3 / Arcade 3 / Strategy 2; favourites persist across reload; featured sheet and shelf sections render.
- **Settings:** sound, music and reduced-motion controls; switching themes updates `data-theme` and survives reload; Sumi Ink renders correctly across home and games.
- **Folio:** populated ledger stats, export produces a versioned JSON file, invalid and wrong-shape imports are rejected with messages and leave progress intact, rich backup import restores scores/achievements/favourites/themes, reset clears everything back to defaults.
- **Routing:** direct loads and refreshes on `/play/:id` (all eight) and `/folio` return 200; unknown route renders the folded-away page.
- **Paper Match:** full table cleared by pairing cards; rating S, score 950 recorded; achievements and end sheet shown.
- **Paper Blocks:** pieces placed by pointer; line sweep and scoring verified; no duplicate-key warnings.
- **Paper Dash:** title, start, jump, pause/resume, game over, end sheet; run persisted (best distance/cranes). After the jump fix below, re-verified on a fresh production build: Space, ArrowUp, canvas pointer and the on-screen Jump button all lift the fox (≈225 px single-jump apex, ≈326 px with a double jump) and land cleanly; a live run scored 60 m, 1 crane (65 pts) and stored it; Run again restarts. Touch checks on 390×844, 844×390 and 1440×900 touch contexts all register both canvas tap and Jump button taps.
- **Post-release fixes (2026-12-29):**
  - *Paper Dash jump never left the ground.* The airborne step integrated `foxY += foxVY·dt` then clamped `foxY <= 0` back to the ground, so the first frame of every jump snapped the fox down and reset it to grounded. Extracted `stepFoxAir` in `src/games/dash/logic.ts` (exact constant-acceleration step, landing only when descending) with 6 new unit tests covering lift-off, apex, frame-rate independence, scale and tuck/double-jump behaviour.
  - *In-play notices on touch tablets/desktops.* On wide touch screens the bottom-right toast could cover the Jump button; in-game toasts now open below the HUD at top-right unless the primary pointer is fine.
- **Paper Flight:** title, start, steering, crash, end sheet; run persisted (best stars/score).
- **Paper Maze:** full three-garden round solved programmatically against the canvas (15×15, 17×17, 19×19); garden dialogs, timer, final result and stored record verified.
- **Paper Stack:** title, start, four drops, HUD height and score updating.
- **Paper Chess:** title setup, e4 played, AI reply e5, move list and status; no errors.
- **Paper Golf:** full six-hole round completed at −8 (three aces and three birdies, 12 strokes) → "3 aces in one round." end sheet with six-hole scorecard, 1,630 points stored (`bestScore: 1630`, label `1630 pts · −8 · 12 strokes`, `bestToPar: -8`, `bestStrokes: 12`, `rounds: 1`, `aces: 3`, `goodRounds: 1`), unlocking First Fold, Under Par and Hole in One; pointer slingshot, keyboard/Space charge, on-screen aim buttons, Hold-to-putt button, pause-during-charge reset, shell restart, water penalty and reset to last safe spot, and Leave table; console clean.
- **Responsive:** 390×844 portrait (home, menu, settings, folio, all eight games), 844×390 landscape (golf, match, home). No horizontal overflow; short-landscape shell min-height fixed so golf's bottom control deck sits fully in view (bottom 384 of 390); in-play toasts moved clear of controls on mobile/landscape and lifted above the desktop golf deck.
- **Production preview:** all routes and games start from `http://127.0.0.1:4173`; fonts loaded locally; **0 external requests**, 0 failed requests, 0 console/page errors.
- **Live deployment** (`https://paperplay-delta.vercel.app`, 2026-12-29):
  - `GET /` → 200; title and 8 gallery cards render; custom fonts load from the same origin; visuals confirmed by screenshot.
  - Direct loads of `/folio`, `/play/golf`, `/play/chess`, `/play/maze`, `/play/match` and unknown paths all return 200 and render the right page via SPA rewrites; hard refresh on `/play/golf` works.
  - On the live build, starting Golf and putting hole 1 produced the Hole in One banner; `paperplay.progress.v1` written locally on the `paperplay-delta.vercel.app` origin.
  - Landscape phone check (844×390): Golf controls end at 384px inside a 390px viewport, no page scroll.
  - 0 external requests, 0 failed requests, 0 console/page errors.

### Publishing

- Git repository on `main`; source, docs and lockfile committed (`dist/`, `node_modules/`, `.vercel/` ignored).
- GitHub: [astafofo/paperplay](https://github.com/astafofo/paperplay) — public repository, `main` pushed.
- Vercel Hobby project `astafofos-projects/paperplay`: production deployment `dpl_HBtgnTCpHYr34vd4MgHoudsMWMvV` live at **https://paperplay-delta.vercel.app** (Vite preset: build `npm run build`, output `dist`, SPA rewrites and security/cache headers from `vercel.json`).
- The Vercel project is linked to the GitHub repository, so pushes to `main` deploy to production automatically (verified by the deployment triggered from commit `d0b609d`).

## Known notes

- Two ESLint fast-refresh warnings remain because `GameContext.tsx` exports a hook beside its provider and `AnimalArt.tsx` exports the animal metadata beside its art component; both are intentional and non-blocking.
- Paper Golf uses a purpose-built deterministic stepping physics model rather than Matter.js, which keeps the six holes tuned and unit-testable.

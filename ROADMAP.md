# PaperPlay — Development Roadmap

## Milestone A — Architecture, design system and homepage
- Scaffold Vite + React 19 + TypeScript strict, routing, lint/test tooling.
- Central design tokens, paper textures, typography, shared primitives.
- Versioned local progress store, audio engine, game registry and lazy game shell.
- Custom wordmark, origami hero artwork, featured game, discovery gallery, filters, personal shelf, folio page, settings.
- **Exit:** homepage, folio and shell compile, lint, build; games still to come.

## Milestone B — Paper Match and Paper Blocks
- Paper Match: 12 original origami animal plates, three difficulties, timer/moves, flip choreography, ratings.
- Paper Blocks: 8×8 board, three-piece tray, pointer drag + tap/keyboard placement, line clears, combos, game-over.
- Logic unit tests for both.

## Milestone C — Paper Dash and Paper Flight
- Paper Dash: Canvas runner, parallax folded valley, jumps/double-jump, obstacles, collectibles, escalating pace, high score.
- Paper Flight: Canvas glider, pointer/keyboard steering, clouds/islands/obstacles, star chains, difficulty curve.
- Adaptive canvas DPR and full loop cleanup.

## Milestone D — Paper Maze and Paper Stack
- Paper Maze: seeded procedural mazes, three sizes, smooth grid movement, collectibles, timer, level progression.
- Paper Stack: Matter.js tower with crane sway, drops, boxes/books/envelopes, camera rise, topple detection.
- Keyboard + touch controls and pause-safe simulation.

## Milestone E — Paper Chess and Paper Golf
- Paper Chess: chess.js rules, origami piece set, local 2P + three AI depths, legal move hints, undo, history, results.
- Paper Golf: six handcrafted holes, drag-aim/power, Matter.js or custom collision physics, hazards, stroke play, ratings.
- Chess AI tests / golf physics sanity tests.

## Milestone F — Progression, achievements and personalization
- Persistent bests/labels, recent history, favourites, play counts, active time.
- 20+ achievement definitions with automatic unlock toasts.
- Six unlockable paper themes, reduced-motion and audio preferences.
- Export / import / reset with validation; folio page.

## Milestone G — Visual refinement, performance and accessibility
- Responsive audit across 360px mobile, tablet and desktop; fullscreen and touch controls.
- Focus states, dialog semantics, reduced motion, contrast, aria labels.
- Bundle check, lazy route chunks, asset compression, memory/event cleanup audit.

## Milestone H — Production verification and deployment
- Typecheck, lint, unit tests, production build.
- Browser end-to-end smoke + gameplay checks for every game, reloads, direct URLs, persistence.
- README, third-party notices, `.gitignore`.
- GitHub public repo `astafofo/paperplay`; Vercel production deployment; verify production URLs.

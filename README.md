# PaperPlay

**Eight small browser games, beautifully folded.** PaperPlay is a free, public collection of casual puzzle, arcade and strategy games sharing one origami-inspired editorial identity. No accounts, no adverts, no tracking, no backend — just open the page and play.

Everything you see is drawn in code: the folded-paper illustrations, the thumbnails, the origami characters and the paper grain. Every sound and the quiet background music are synthesized in the browser with the Web Audio API.

**Live site:** [paperplay-delta.vercel.app](https://paperplay-delta.vercel.app) · **Source:** [github.com/astafofo/paperplay](https://github.com/astafofo/paperplay)

## The collection

| Plate | Game | Type | How it plays |
| --- | --- | --- | --- |
| 01 | **Paper Match** | Memory · Puzzle | Turn over hand-folded origami animals and reunite every pair. Three table sizes — Cozy (6 pairs), Classic (8) and Cabinet (12) — each scored on moves and pace with an S–C stamp. |
| 02 | **Paper Blocks** | Block puzzle | Fit cut-paper polyominoes onto an 8×8 sheet. Fill rows or columns to sweep them clean, chain combos, and keep going while any of the three tray pieces still fits. Drag, tap-then-tap, or play with the keyboard. |
| 03 | **Paper Dash** | Endless runner | Carry a paper fox across a folded valley. Jump, double-jump and tuck under washi banners, gather floating cranes, and keep pace as the valley quickens. |
| 04 | **Paper Flight** | Glider arcade | Steer a folded dart through clouds and drifting islands, gather honey stars and thread the gaps. Let go and the plane sinks; one touch folds the flight. |
| 05 | **Paper Maze** | Maze · Puzzle | Walk procedurally folded gardens from the sage marker to the coral gate. Collect honey stars, race the clock, and clear three ever-larger maps to finish a round. |
| 06 | **Paper Stack** | Physics arcade | Lower parcels, books, envelopes, boxes and postcards from a swaying crane. Land them cleanly with Matter.js physics and see how high the tower stands before it leans, topples or falls short. |
| 07 | **Paper Chess** | Strategy | Full-rules chess powered by chess.js, with an origami army. Play a friend on one board or face the folded computer on Gentle, Steady or Sharp. Legal-move hints, move history, undo, promotion picker, check/checkmate and draw detection included. |
| 08 | **Paper Golf** | Tabletop physics | Six handcrafted holes on tracing-paper greens. Drag back from the ball and release for a slingshot putt, or hold Space on the power meter. Folded walls bounce, sandpaper slows, paper ponds cost a penalty stroke, and every hole pays out against par (20 for the card). |

### Controls at a glance

| Game | Keyboard | Touch / pointer |
| --- | --- | --- |
| Paper Match | `Tab` to a card, `Enter` to flip | Tap a card |
| Paper Blocks | `Tab` picks a tray piece, arrows move, `Enter` places | Drag a piece, or tap a piece then a square |
| Paper Dash | `Space` / `↑` jump (twice for a double jump), `↓` tuck | Tap the stage to jump, or use Jump / Tuck |
| Paper Flight | Arrows or `WASD` to steer | Drag anywhere on the sky |
| Paper Maze | Arrows or `WASD` to walk | Swipe the map or use the on-screen pad |
| Paper Stack | `←` `→` or `A` `D` to sway, `Space` to drop | Hold the sway pads, tap Drop |
| Paper Chess | Arrows move the cursor, `Enter` selects and moves | Tap a piece, then a marked square |
| Paper Golf | `←` `→` aim, hold `Space` to charge, release to putt | Drag back from the ball and release; or use the on-screen aim and Hold to putt |
| Any game | `Esc` or `P` pauses and resumes | Pause button in the top bar |

Every game also supports restart, fullscreen, and a sound toggle from its top bar.

## Around the games

- **Home page** — custom wordmark, animated origami crane hero, a featured spread for Paper Match, a filterable discovery gallery (All / Puzzle / Arcade / Strategy), favourites, recently played games and current high scores.
- **Folio (`/folio`)** — the personal ledger: best scores and labels, play counts, active time, achievements, unlocked paper themes, and data tools to export a JSON backup, import it on another device or start fresh.
- **Progress and achievements** — 23 achievements across the eight games and collection-wide milestones; six paper themes. Everything is saved locally in `localStorage` under the versioned key `paperplay.progress.v1`. Plays, bests, labels, favourites, recents, stats, settings and unlocks persist across reloads.
- **Six paper stocks** — Rice Paper (default), Sora Blue (play three different games), Matcha (four achievements), Sakura (eight achievements), Honey (twelve achievements) and Sumi Ink, a night mode (play all eight games).
- **Settings** — sound effects, background music and motion preference (match device, reduce or full). Reduced motion is honoured everywhere: CSS transitions, Motion animations, canvas particles and screen shake.
- **Local-only data** — exports are validated on import, and malformed or unrelated files are rejected without touching existing progress. Nothing leaves the device.
- **Accessibility** — semantic buttons and links, visible focus rings, keyboard-operable menus, dialogs with focus trapping and `Esc` to close, ARIA labels on icon-only controls, live regions for round status, canvas games with keyboard and touch controls, and `prefers-reduced-motion` support.
- **Error recovery** — a route-level error boundary catches a failing game and offers a way back to the table.

## Tech stack

- [React 19](https://react.dev) + [TypeScript](https://www.typescriptlang.org) (strict) built with [Vite](https://vite.dev)
- [React Router](https://reactrouter.com) for routes; every game is lazy-loaded into a shared `GameShell`
- [Motion](https://motion.dev) for page and UI choreography
- Canvas 2D with adaptive DPR for Paper Dash, Paper Flight, Paper Maze, Paper Stack and Paper Golf, plus DOM/CSS/SVG for the card and board games
- [Matter.js](https://brm.io/matter-js/) physics for Paper Stack; a purpose-built deterministic stepping model for Paper Golf
- [chess.js](https://github.com/jhlywa/chess.js) for chess rules, with a small built-in evaluation and search for the computer opponent
- Web Audio API synthesis for every sound effect and the generative background music loop
- Self-hosted [Fraunces](https://github.com/undercasetype/Fraunces) and [DM Sans](https://github.com/googlefonts/dm-fonts) variable fonts via Fontsource
- [Vitest](https://vitest.dev) for unit tests; [Playwright](https://playwright.dev) is installed for optional browser checks

No paid services, APIs, analytics, ads, accounts or remote assets are used.

## Getting started

Requires Node `^20.19.0` or `>=22.12.0`.

```bash
npm install
npm run dev
```

Vite prints the local address (by default `http://localhost:5173`).

### Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the Vite dev server with hot reload |
| `npm run typecheck` | Strict TypeScript project check |
| `npm run lint` | ESLint across the repository |
| `npm run test` | Run the Vitest logic suite once |
| `npm run test:watch` | Run the logic suite in watch mode |
| `npm run build` | Type-check and build the production bundle into `dist/` |
| `npm run preview` | Serve the production build locally |

## Project layout

```text
src/
  App.tsx                 routes, scroll management, lazy loading, error boundary
  main.tsx                entry point, font and style imports
  components/             wordmark, header, footer, modal, settings, toasts, artwork, hero, error boundary
  pages/                  HomePage, FolioPage, GameShell, NotFoundPage
  styles/                 tokens.css (single source of design decisions), base, chrome, home, folio, game-shell
  lib/
    store.ts              versioned progress store, persistence, export/import/reset
    achievements.ts       achievement definitions and predicates
    themes.ts             unlockable paper stocks
    audio.ts              Web Audio synthesis engine (SFX + generative music)
    format.ts, hooks.ts, types.ts
  games/
    catalog.ts            game metadata, controls and instructions
    GameContext.tsx       context handed to every game by GameShell
    useGameSession.ts     play counting and active-time tracking
    registry.ts           lazy-loaded game components
    canvas.ts             shared canvas helpers (DPR, palette, paper crane, polygons)
    match/ blocks/ dash/ flight/ maze/ stack/ chess/ golf/
                          each game with its logic, unit tests, component and styles
public/                   favicon, Open Graph artwork, robots.txt
```

### Routes

- `/` — home page
- `/play/:gameId` — lazy-loaded game shell for `match`, `blocks`, `dash`, `flight`, `maze`, `stack`, `chess` or `golf`
- `/folio` — personal progress, achievements, themes and backup tools
- `*` — folded-away not-found page

### How each game plugs in

Every game is a default-exported React component in `src/games/<id>/`, lazily loaded through `src/games/registry.ts`. `GameShell` provides `useGame()` — `paused`, `sfx`, `recordScore`, `beginSession`, `exit`, `restart`, `reducedMotion` and more — and renders the shared title/end patterns, pause sheet, restart and fullscreen chrome. Games keep their state locally, call `recordScore` once per completed run, run a single requestAnimationFrame loop, and cancel animation frames, timers, observers, pointer listeners and audio on unmount.

Design decisions live in `src/styles/tokens.css`; artwork is original and code-drawn; text and code conventions are described in `AGENTS.md` and `ART_DIRECTION.md`.

## Quality checks

```bash
npm run typecheck
npm run lint
npm run test
npm run build
```

The unit suite covers the shared store and achievements plus the pure logic of every game: match scoring and deck generation, block placement and line clearing, dash and flight pacing, maze generation and pathing, stack scoring and sway, chess status and AI search, and golf physics and scoring. Browser smoke checks were run with Playwright against the dev server for every route and game, direct-URL refreshes, persistence, export/import/reset, theme switching, and mobile and desktop layouts.

## Deployment

PaperPlay is live on Vercel at [paperplay-delta.vercel.app](https://paperplay-delta.vercel.app). It is a static single-page app. `vercel.json` configures the Vercel Hobby project:

- **Framework:** Vite
- **Build command:** `npm run build`
- **Output directory:** `dist`
- **SPA fallback:** non-asset paths rewrite to `/index.html`, so direct URL refreshes on `/play/golf`, `/folio`, and others work
- **Caching:** hashed files under `/assets/*` are immutable; long-lived security headers are added for all paths

To deploy your own copy, import the repository into Vercel or run `npx vercel` from the project root. No environment variables or backend services are required. The public repository is connected to the Vercel project, so every push to `main` deploys to production automatically.

## Credits and license

Original concept, code, writing and artwork for PaperPlay. Third-party packages and fonts are listed with their licenses in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md). Project code is released under the [MIT License](LICENSE).

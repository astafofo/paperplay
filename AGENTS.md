# PaperPlay — Permanent Project Instructions

## What PaperPlay is

PaperPlay is a free, public browser gaming platform: eight carefully crafted casual games unified by an origami-inspired editorial identity. Origami is the **visual language**, never the gameplay mechanic. PaperPlay is an independent product — not an origami simulator, portfolio, or tutorial.

Never add developer or personal branding to the product interface. Required open-source license notices may be kept in `THIRD_PARTY_NOTICES.md`.

## Non-negotiables

- Zero-cost stack only: open-source dependencies, free fonts bundled locally, no paid APIs, ads, accounts, or backend.
- No mandatory registration. All progress lives locally on the device.
- Never fake functionality, previews, leaderboards, multiplayer, or cloud sync.
- Every shipped game must be genuinely playable, pause cleanly, restart cleanly, and release every listener, timer, animation frame, physics world, and audio node when unmounted.
- Do not claim a check passed unless it was actually run successfully.

## Technical conventions

- **Stack:** React 19, TypeScript (strict), Vite, React Router, Motion, Canvas 2D, Matter.js (Paper Stack physics; Paper Golf uses a purpose-built deterministic stepping model), chess.js (Paper Chess rules), Web Audio API, localStorage.
- **Rendering choice:** DOM/CSS/SVG for card and board games; Canvas 2D with adaptive resolution for action and physics games. Do not add Three.js unless real 3D materially improves a game.
- **Routes:** `/` home, `/play/:gameId` lazy-loaded game shell, `/folio` personal progress. Game modules live in `src/games/<id>/` and are registered in `src/games/registry.ts`.
- **Game contract:** every game exports a default React component rendered inside `GameShell`. It reads `useGame()` for `paused`, `sfx`, `recordScore`, `beginSession`, `exit`, `restart`, and `reducedMotion`. Game-specific state lives in the game module. Use `useGameSession(started, paused)` for play counting and active time.
- **Tokens:** all colour, type, spacing, shadow, radius, and motion decisions come from `src/styles/tokens.css`. Do not scatter new hex values through components. The paper palette in `ART_DIRECTION.md` is canonical.
- **Artwork:** all artwork is original and code-drawn (inline SVG, CSS, or Canvas). No stock images, emoji as primary art, placeholder art, or external asset URLs.
- **Audio:** never import mp3 files. Use the shared Web Audio synthesis engine in `src/lib/audio.ts`. All sounds must obey the sound setting; music must obey the music setting. Audio contexts must be created lazily after a user gesture.
- **Persistence:** all reads/writes go through the versioned store in `src/lib/store.ts`. Progress exports/imports must validate shape. Do not access `localStorage` directly from components.
- **Accessibility:** semantic buttons/links, visible focus rings, keyboard-operable menus and dialogs, ARIA labels on icon-only controls, 44px touch targets where practical, contrast checked. Every animation must respect reduced motion. Canvas games need keyboard and pointer/touch controls.
- **Performance:** lazy-load routes/games, cancel animation frames and observers on unmount, cap DPR, pause loops when paused/hidden, avoid per-frame allocations and React state updates, keep the initial bundle lean. No unnecessary dependencies.
- **Copy:** spare, specific, editorial. No generic SaaS filler ("revolutionize", "unlock your potential"), no meaningless statistics.

## Verification before publishing

1. `npm run typecheck`
2. `npm run lint`
3. `npm run test` (game-logic unit tests)
4. `npm run build`
5. Browser smoke test of homepage, folio, every route, direct-URL refresh, persistence, mobile and desktop layouts, and each game's core loop.
6. `git status` clean except intended files; confirm no secrets or build output are tracked.

## Deployment

- GitHub repository: `astafofo/paperplay` (public).
- Vercel Hobby project using the Vite preset: build `npm run build`, output `dist`. SPA fallback via `vercel.json` rewrites to `/index.html`.
- Keep `main` deployable at all times once deployment is live.

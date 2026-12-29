# PaperPlay — Art Direction

## Idea in one line

A quiet studio table covered in hand-folded paper toys and printed game boards — seen through the eyes of an independent Japanese-inspired editorial magazine.

The interface should feel **printed, cut, creased and assembled**, not rendered in glass. Paper is shown through layered surfaces, visible fold lines, deckled edges, tape, soft contact shadows, ink stamps, and tactile grain. Colour is applied like coloured washi sheets laid over warm rice paper.

## Palette

| Token | Hex | Role |
| --- | --- | --- |
| Rice paper | `#F5EFE4` | Base surface, breathing room |
| Coral | `#ED806D` | Primary action, energy, Paper Dash / Match |
| Sage | `#8FAF98` | Calm, growth, Paper Maze / Golf |
| Sky blue | `#8CAAC8` | Air, motion, Paper Flight / Blocks |
| Honey yellow | `#EBCB77` | Highlights, collectibles, Paper Stack |
| Charcoal ink | `#292724` | Type, line work, deep shadow |

Derived tints (paper-soft, ink-soft, coral-deep, etc.) live only in `src/styles/tokens.css`. Each game is assigned one lead accent and owns a distinct composition; accents never drift into purple gradients, neon, or glassmorphism.

### Unlockable paper themes

Themes change the paper stock and ink temperature through `data-theme`, keeping the core palette and all artwork legible.

- **Rice** — default warm ivory (`#F5EFE4`)
- **Sora** — cool blue-white stock (`#EAF0F4`) — unlock: play 3 different games
- **Matcha** — pale sage stock (`#EDF0E4`) — unlock: earn 4 achievements
- **Sakura** — blush stock (`#F7EBE5`) — unlock: earn 8 achievements
- **Honey** — warm cream stock (`#F6EEDB`) — unlock: earn 12 achievements
- **Sumi** — deep night-paper with light ink (`#252320`) — unlock: play all 8 games

## Typography

- **Display / editorial:** Fraunces Variable (bundled via `@fontsource-variable/fraunces`). Tight tracking, large sizes, italic for warmth and emphasis, optical sizing on. Headlines break like magazine covers; they do not sit inside centered hero stacks.
- **Body / interface:** DM Sans Variable (bundled via `@fontsource-variable/dm-sans`). Clean, friendly, never the default system stack.
- Small labels use uppercase DM Sans with generous tracking, like printed folio marks (`PLATE 03 · PUZZLE`).
- Numbers in scores use Fraunces with tabular numerals where alignment matters.

## Texture & material

- Global paper grain: inline SVG `feTurbulence` noise overlay at very low opacity plus a faint fibre wash. No raster textures.
- Fold vocabulary: clipped corners, diagonal crease lines, fold-shadow gradients from light edge to deep edge, thin ink keylines, dashed stitch lines, kraft tape strips, rubber-stamp marks.
- Corners are mostly sharp or subtly cut (2–10px). Avoid a sea of perfectly rounded cards. Buttons are cut-paper labels with a hard offset shadow, not glossy pills.
- Shadows are warm and soft (`rgba(57, 42, 27, …)`) and short, as if paper layers are a few millimetres apart.

## Motion

- **Page & UI:** sheets slide/settle into place (translate + small rotate), card lifts with offset shadow, staggered gallery reveals, gentle 4–7s floating for folded mobiles. No elastic bounce on large surfaces.
- **Games:** quick, legible feedback (120–350ms) — card flips, piece snap, row sweep, particle bursts. Pauses freeze simulation; restarts reset instantly.
- **Reduced motion:** CSS kills transforms/animations when `prefers-reduced-motion` or settings say reduce; canvas loops disable shake, parallax drift, and particles.

## Composition

- **Homepage:** asymmetric editorial spread. Left: oversized headline and invitation. Right: interactive folded-paper still life (crane, fox, sun disc) with slow floating. Below: one featured playable game laid out like a magazine feature, then the collection as a numbered catalogue with filters, then the visitor's personal shelf.
- **Game cards:** each has a unique paper artwork plate (custom SVG scene) and typographic layout. Avoid eight identical white rectangles; vary spans/orientation on desktop while keeping scanability and mobile single-column clarity.
- **Game shells:** minimal top strip (back, title, pause, restart, sound, fullscreen), game fills the stage. Title screens are poster-like with instructions, difficulty chips, and one clear action.
- **Overlays/pause/end screens:** cut-paper posters centered over a dimmed, blurred-but-legible stage — never generic modal chrome.

## Game worlds

| Game | Lead accent | World & motifs | Signature details |
| --- | --- | --- | --- |
| Paper Match | Coral + honey | Folded zoo: crane, fox, rabbit, whale, frog, owl, koi, butterfly, turtle, elephant, swan, deer | Thick letterpress cards with origami animal plates, 3D flip, ink stamp match marks |
| Paper Blocks | Sky blue + coral | Sheet of graph paper on a studio desk | Cut-paper polyominoes with crease shading, sweep-clean rows with paper strips flying |
| Paper Dash | Coral + honey | Layered dusk valley of folded ridges | Folded fox runner, jumping over paper rocks/ferns, floating cranes, parallax peaks |
| Paper Flight | Sky blue + rice | Boundless cut-paper sky archipelago | White dart plane, drifting cloud cutouts, floating islands, golden stars, ribbon trail |
| Paper Maze | Sage + charcoal | Folded garden labyrinth | Creased walls, lantern-lit floor, honey stars, coral exit flag, map-like footprints |
| Paper Stack | Honey + sage | Desktop construction yard | Paper boxes, envelopes, books and parcels swaying from a paper crane crane; weighty topple |
| Paper Chess | Charcoal + cream | Architectural pop-up chessboard | Ivory vs coral-ink origami armies, fold-line squares, letterpress coordinates |
| Paper Golf | Sage + coral | Six miniature tabletop courses | Tracing-paper greens, folded walls, paper ponds, sandpaper traps, pinned flags, scorecard |

## Voice

Short, warm, observant, confident. Headlines like a feature magazine ("Small games, beautifully folded."), never hype. Labels read like print captions. No exclamation-mark clutter.

## Explicitly avoid

Purple gradients, glassmorphism, neon, generic SaaS hero copy, dashboard sidebars, rows of pill buttons, emoji artwork, system-font typography, stock illustrations, filler stats ("10k+ players"), fake live-activity tickers, and placeholder cards.

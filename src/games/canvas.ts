/** Shared Canvas 2D helpers used by the arcade and physics games. */

export interface CanvasPalette {
  coral: string;
  coralDeep: string;
  sage: string;
  sageDeep: string;
  sky: string;
  skyDeep: string;
  honey: string;
  honeyDeep: string;
  ink: string;
  rice: string;
  paper: string;
  paperSoft: string;
  paperDeep: string;
  paperEdge: string;
  inkSoft: string;
  white: string;
}

const FALLBACK: CanvasPalette = {
  coral: '#ED806D',
  coralDeep: '#C25C4A',
  sage: '#8FAF98',
  sageDeep: '#5C7D67',
  sky: '#8CAAC8',
  skyDeep: '#5C7E9F',
  honey: '#EBCB77',
  honeyDeep: '#B4923F',
  ink: '#292724',
  rice: '#F5EFE4',
  paper: '#F5EFE4',
  paperSoft: '#FAF6EE',
  paperDeep: '#E9E0D0',
  paperEdge: '#D7CBB7',
  inkSoft: '#58534B',
  white: '#FFFDF8',
};

/** Reads the canonical palette + current paper tokens from CSS custom properties. */
export function readPalette(): CanvasPalette {
  if (typeof window === 'undefined') return FALLBACK;
  const styles = getComputedStyle(document.documentElement);
  const get = (name: string, fallback: string): string => {
    const value = styles.getPropertyValue(name).trim();
    return value || fallback;
  };
  return {
    coral: get('--c-coral', FALLBACK.coral),
    coralDeep: get('--c-coral-deep', FALLBACK.coralDeep),
    sage: get('--c-sage', FALLBACK.sage),
    sageDeep: get('--c-sage-deep', FALLBACK.sageDeep),
    sky: get('--c-sky', FALLBACK.sky),
    skyDeep: get('--c-sky-deep', FALLBACK.skyDeep),
    honey: get('--c-honey', FALLBACK.honey),
    honeyDeep: get('--c-honey-deep', FALLBACK.honeyDeep),
    ink: get('--c-ink', FALLBACK.ink),
    rice: get('--c-rice', FALLBACK.rice),
    paper: get('--paper', FALLBACK.paper),
    paperSoft: get('--paper-soft', FALLBACK.paperSoft),
    paperDeep: get('--paper-deep', FALLBACK.paperDeep),
    paperEdge: get('--paper-edge', FALLBACK.paperEdge),
    inkSoft: get('--ink-soft', FALLBACK.inkSoft),
    white: get('--white', FALLBACK.white),
  };
}

/** Converts #rgb / #rrggbb to an rgba() string. Passes through non-hex colours. */
export function withAlpha(color: string, alpha: number): string {
  const a = Math.max(0, Math.min(1, alpha));
  const hex = color.trim();
  if (!hex.startsWith('#')) return hex;
  let r = 0;
  let g = 0;
  let b = 0;
  if (hex.length === 4) {
    r = parseInt(hex[1] + hex[1], 16);
    g = parseInt(hex[2] + hex[2], 16);
    b = parseInt(hex[3] + hex[3], 16);
  } else if (hex.length === 7) {
    r = parseInt(hex.slice(1, 3), 16);
    g = parseInt(hex.slice(3, 5), 16);
    b = parseInt(hex.slice(5, 7), 16);
  } else {
    return hex;
  }
  if (!Number.isFinite(r) || !Number.isFinite(g) || !Number.isFinite(b)) return hex;
  return `rgba(${r}, ${g}, ${b}, ${a})`;
}

/** Deterministic hash → [0, 1). Used for peaks, clouds and decorations. */
export function hash01(seed: number, n: number): number {
  let x = Math.imul(seed ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(n + 0x7f4a7c15, 0xc2b2ae35);
  x ^= x >>> 15;
  x = Math.imul(x, 0x2c1b3c6d);
  x ^= x >>> 12;
  x = Math.imul(x, 0x297a2d39);
  x ^= x >>> 15;
  return (x >>> 0) / 4294967296;
}

/**
 * Sizes the canvas backing store to its CSS box × capped DPR and resets the
 * transform to CSS pixels. Returns the current CSS size.
 */
export function syncCanvas(
  canvas: HTMLCanvasElement,
  ctx: CanvasRenderingContext2D,
  maxDpr = 2,
): { w: number; h: number } {
  const w = Math.max(1, canvas.clientWidth);
  const h = Math.max(1, canvas.clientHeight);
  const dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
  const bw = Math.round(w * dpr);
  const bh = Math.round(h * dpr);
  if (canvas.width !== bw || canvas.height !== bh) {
    canvas.width = bw;
    canvas.height = bh;
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { w, h };
}

/** Fills/strokes a polygon from [x, y] pairs. */
export function fillPoly(
  ctx: CanvasRenderingContext2D,
  pts: ReadonlyArray<readonly [number, number]>,
  fill: string,
  stroke?: string,
  lineWidth = 2,
): void {
  ctx.beginPath();
  pts.forEach(([x, y], i) => {
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lineWidth;
    ctx.lineJoin = 'round';
    ctx.stroke();
  }
}

/** Draws the classic folded crane mark at (x, y) with a given scale. */
export function drawPaperCrane(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  s: number,
  pal: CanvasPalette,
  wingLift = 0,
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  const stroke = pal.ink;
  const lw = 1.7 / s;
  // back wing
  fillPoly(ctx, [[-8, 4], [-4, -22 - wingLift], [12, -6], [2, 8]], pal.honeyDeep, stroke, lw);
  // body
  fillPoly(ctx, [[-22, 6], [-6, -6], [14, 0], [22, 10], [6, 18], [-8, 14]], pal.honey, stroke, lw);
  // front wing
  fillPoly(ctx, [[-2, -4], [8, -28 - wingLift * 0.6], [24, 2], [10, 8]], pal.rice, stroke, lw);
  // tail
  fillPoly(ctx, [[-22, 6], [-36, -6], [-42, -2], [-28, 12], [-10, 14]], pal.coral, stroke, lw);
  // head + beak
  fillPoly(ctx, [[22, 10], [38, 2], [34, 14], [16, 18]], pal.coralDeep, stroke, lw);
  fillPoly(ctx, [[38, 2], [46, -4], [40, 8]], pal.honey, stroke, lw);
  // creases
  ctx.strokeStyle = withAlpha(pal.ink, 0.35);
  ctx.lineWidth = 1.2 / s;
  ctx.beginPath();
  ctx.moveTo(-6, -6);
  ctx.lineTo(10, 8);
  ctx.stroke();
  ctx.restore();
}

import type { Color, PieceSymbol } from 'chess.js';

type Tone = 'main' | 'light' | 'shade' | 'accent';

interface Poly {
  pts: string;
  tone: Tone;
}

interface Dot {
  cx: number;
  cy: number;
  r: number;
  tone: Tone;
}

interface PieceShape {
  polys: Poly[];
  dots?: Dot[];
}

/** Original code-drawn origami chess pieces in a 48 × 48 box, bottoms at y = 44. */
const SHAPES: Record<PieceSymbol, PieceShape> = {
  p: {
    polys: [
      { pts: '11,39 37,39 40,44 8,44', tone: 'main' },
      { pts: '11,39 24,39 20,44 8,44', tone: 'light' },
      { pts: '19,21 29,21 32,31 36,39 12,39 16,31', tone: 'main' },
      { pts: '24,21 29,21 32,31 24,30', tone: 'light' },
      { pts: '24,30 32,31 36,39 24,39', tone: 'shade' },
      { pts: '17,21 31,21 32,25 16,25', tone: 'accent' },
      { pts: '24,6 30,14 24,21 18,14', tone: 'main' },
      { pts: '24,6 30,14 24,14', tone: 'light' },
      { pts: '24,14 30,14 24,21', tone: 'shade' },
    ],
  },
  r: {
    polys: [
      { pts: '10,39 38,39 40,44 8,44', tone: 'main' },
      { pts: '10,39 24,39 20,44 8,44', tone: 'light' },
      { pts: '17,22 31,22 34,39 14,39', tone: 'main' },
      { pts: '17,22 24,22 24,39 14,39', tone: 'light' },
      { pts: '24,22 31,22 34,39 24,39', tone: 'shade' },
      { pts: '11,11 17,11 17,16 22,16 22,11 26,11 26,16 31,16 31,11 37,11 35,22 13,22', tone: 'main' },
      { pts: '11,11 24,11 24,16 17,16 17,11', tone: 'light' },
      { pts: '24,11 37,11 35,22 24,22', tone: 'shade' },
      { pts: '14,25 34,25 33,29 15,29', tone: 'accent' },
    ],
  },
  n: {
    polys: [
      { pts: '10,39 38,39 40,44 8,44', tone: 'main' },
      { pts: '10,39 24,39 20,44 8,44', tone: 'light' },
      { pts: '15,39 16,31 20,23 12,20 18,10 25,5 29,9 34,10 35,15 31,17 34,25 37,31 36,39', tone: 'main' },
      { pts: '18,10 25,5 29,9 24,13 18,15', tone: 'light' },
      { pts: '29,9 34,10 35,15 31,17 34,25 37,31 36,39 28,39 28,27 24,13', tone: 'shade' },
      { pts: '25,5 29,9 25,12', tone: 'accent' },
    ],
    dots: [{ cx: 21.5, cy: 16.5, r: 1.7, tone: 'accent' }],
  },
  b: {
    polys: [
      { pts: '11,39 37,39 40,44 8,44', tone: 'main' },
      { pts: '11,39 24,39 20,44 8,44', tone: 'light' },
      { pts: '24,11 31,22 33,30 29,39 19,39 15,30 17,22', tone: 'main' },
      { pts: '24,11 24,39 19,39 15,30 17,22', tone: 'light' },
      { pts: '24,11 31,22 33,30 29,39 24,39', tone: 'shade' },
      { pts: '23.2,17 24.8,17 25.8,25 22.2,25', tone: 'light' },
      { pts: '24,4 28,9 24,13 20,9', tone: 'main' },
      { pts: '19,27 29,27 30,30 18,30', tone: 'accent' },
    ],
  },
  q: {
    polys: [
      { pts: '10,39 38,39 40,44 8,44', tone: 'main' },
      { pts: '10,39 24,39 20,44 8,44', tone: 'light' },
      { pts: '9,17 14,21 17,10 21,19 24,6 27,19 31,10 34,21 39,17 35,39 13,39', tone: 'main' },
      { pts: '9,17 14,21 17,10 21,19 24,6 24,39 13,39', tone: 'light' },
      { pts: '24,6 27,19 31,10 34,21 39,17 35,39 24,39', tone: 'shade' },
      { pts: '15,31 33,31 34,35 14,35', tone: 'accent' },
    ],
    dots: [
      { cx: 9.5, cy: 16, r: 1.7, tone: 'accent' },
      { cx: 17, cy: 9.2, r: 1.7, tone: 'accent' },
      { cx: 24, cy: 5.2, r: 2, tone: 'accent' },
      { cx: 31, cy: 9.2, r: 1.7, tone: 'accent' },
      { cx: 38.5, cy: 16, r: 1.7, tone: 'accent' },
    ],
  },
  k: {
    polys: [
      { pts: '10,39 38,39 40,44 8,44', tone: 'main' },
      { pts: '10,39 24,39 20,44 8,44', tone: 'light' },
      { pts: '22,3 26,3 26,7 30,7 30,11 26,11 26,15 22,15 22,11 18,11 18,7 22,7', tone: 'accent' },
      { pts: '12,19 18,23 20,16 24,22 28,16 30,23 36,19 33,39 15,39', tone: 'main' },
      { pts: '12,19 18,23 20,16 24,22 24,39 15,39', tone: 'light' },
      { pts: '24,22 28,16 30,23 36,19 33,39 24,39', tone: 'shade' },
      { pts: '16,31 32,31 33,35 15,35', tone: 'accent' },
    ],
  },
};

export function PieceGlyph({ type, color, className = '' }: { type: PieceSymbol; color: Color; className?: string }) {
  const shape = SHAPES[type];
  return (
    <svg
      className={`chess-piece chess-piece--${color} ${className}`.trim()}
      viewBox="0 0 48 48"
      aria-hidden="true"
      focusable="false"
    >
      {shape.polys.map((poly, i) => (
        <polygon key={i} points={poly.pts} data-tone={poly.tone} />
      ))}
      {shape.dots?.map((dot, i) => (
        <circle key={`d-${i}`} cx={dot.cx} cy={dot.cy} r={dot.r} data-tone={dot.tone} />
      ))}
    </svg>
  );
}

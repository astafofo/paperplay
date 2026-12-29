import { describe, expect, it } from 'vitest';
import {
  STACK_ORDER,
  STACK_PIECES,
  formatStackLabel,
  isCleanLanding,
  pickPiece,
  stackPoints,
  swayAmplitude,
  swayPeriod,
  type StackPieceKind,
} from './logic';

describe('piece definitions', () => {
  it('defines five distinct, well-formed pieces', () => {
    const kinds = Object.keys(STACK_PIECES) as StackPieceKind[];
    expect(kinds.sort()).toEqual([...STACK_ORDER].sort());
    expect(new Set(STACK_ORDER).size).toBe(STACK_ORDER.length);
    expect(STACK_ORDER).toHaveLength(5);
    expect(new Set(Object.values(STACK_PIECES).map((p) => p.label)).size).toBe(5);
    for (const kind of STACK_ORDER) {
      const def = STACK_PIECES[kind];
      expect(def.kind).toBe(kind);
      expect(def.label.trim().length).toBeGreaterThan(0);
      expect(def.w).toBeGreaterThan(0);
      expect(def.h).toBeGreaterThan(0);
      expect(def.density).toBeGreaterThan(0);
      expect(Number.isInteger(def.basePoints)).toBe(true);
      expect(def.basePoints).toBeGreaterThan(0);
    }
  });

  it('provides real shape variety in width, height and density', () => {
    const defs = STACK_ORDER.map((kind) => STACK_PIECES[kind]);
    expect(new Set(defs.map((d) => d.w)).size).toBe(5);
    expect(new Set(defs.map((d) => d.h)).size).toBe(5);
    expect(new Set(defs.map((d) => d.density)).size).toBe(5);
    const widest = defs.reduce((a, b) => (b.w > a.w ? b : a));
    const tallest = defs.reduce((a, b) => (b.h > a.h ? b : a));
    expect(widest.w).toBeGreaterThan(tallest.w);
    expect(tallest.h).toBeGreaterThan(widest.h);
    expect(STACK_PIECES.box.h).toBeGreaterThan(STACK_PIECES.postcard.h);
    expect(STACK_PIECES.envelope.density).toBeLessThan(STACK_PIECES.book.density);
  });
});

describe('pickPiece', () => {
  it('favours parcels then books on the very first drop', () => {
    expect(pickPiece(0, 0)).toBe('parcel');
    expect(pickPiece(0, 0.59)).toBe('parcel');
    expect(pickPiece(0, 0.599999)).toBe('parcel');
    expect(pickPiece(0, 0.6)).toBe('book');
    expect(pickPiece(0, 0.9)).toBe('book');
    expect(pickPiece(0, 0.999999)).toBe('book');
  });

  it('mixes books, envelopes and parcels on the second drop', () => {
    expect(pickPiece(1, 0)).toBe('book');
    expect(pickPiece(1, 0.449)).toBe('book');
    expect(pickPiece(1, 0.45)).toBe('envelope');
    expect(pickPiece(1, 0.849)).toBe('envelope');
    expect(pickPiece(1, 0.85)).toBe('parcel');
    expect(pickPiece(1, 0.999)).toBe('parcel');
  });

  it('cycles through the full order in five equal bands from the third drop', () => {
    const expected: Array<[number, StackPieceKind]> = [
      [0, 'parcel'],
      [0.199, 'parcel'],
      [0.2, 'book'],
      [0.399, 'book'],
      [0.4, 'envelope'],
      [0.599, 'envelope'],
      [0.6, 'box'],
      [0.799, 'box'],
      [0.8, 'postcard'],
      [0.999, 'postcard'],
    ];
    for (const [r, kind] of expected) expect(pickPiece(2, r)).toBe(kind);
    for (const [r, kind] of expected) expect(pickPiece(25, r)).toBe(kind);
  });

  it('normalizes random values by absolute value and fractional part', () => {
    expect(pickPiece(0, -0.3)).toBe('parcel');
    expect(pickPiece(0, -0.7)).toBe('book');
    expect(pickPiece(1, -0.5)).toBe('envelope');
    expect(pickPiece(2, 1.25)).toBe('book');
    expect(pickPiece(2, -0.5)).toBe('envelope');
    expect(pickPiece(2, 1)).toBe('parcel');
    expect(pickPiece(2, 0.25)).toBe('book');
    expect(pickPiece(2, -1.65)).toBe('box');
  });

  it('always returns a piece from the catalogue', () => {
    for (let landed = 0; landed < 30; landed += 1) {
      for (let i = 0; i < 20; i += 1) {
        expect(STACK_ORDER).toContain(pickPiece(landed, i / 20));
      }
    }
  });
});

describe('swayAmplitude', () => {
  it('grows by 1.9 units per landed piece from a base of 10', () => {
    expect(swayAmplitude(0)).toBe(10);
    expect(swayAmplitude(1)).toBeCloseTo(11.9, 10);
    expect(swayAmplitude(5)).toBeCloseTo(19.5, 10);
    expect(swayAmplitude(10)).toBeCloseTo(29, 10);
  });

  it('caps at 44 world units', () => {
    expect(swayAmplitude(17)).toBeCloseTo(42.3, 10);
    expect(swayAmplitude(18)).toBe(44);
    expect(swayAmplitude(100)).toBe(44);
  });
});

describe('swayPeriod', () => {
  it('eases down from 2.6 seconds by 0.045 seconds per piece', () => {
    expect(swayPeriod(0)).toBe(2.6);
    expect(swayPeriod(1)).toBeCloseTo(2.555, 10);
    expect(swayPeriod(5)).toBeCloseTo(2.375, 10);
    expect(swayPeriod(10)).toBeCloseTo(2.15, 10);
  });

  it('never drops below 1.7 seconds', () => {
    expect(swayPeriod(20)).toBeCloseTo(1.7, 10);
    expect(swayPeriod(21)).toBe(1.7);
    expect(swayPeriod(1000)).toBe(1.7);
  });

  it('remains positive and non-increasing as the tower grows', () => {
    let previous = swayPeriod(0);
    for (let landed = 1; landed <= 60; landed += 1) {
      const current = swayPeriod(landed);
      expect(current).toBeGreaterThan(0);
      expect(current).toBeLessThanOrEqual(previous);
      previous = current;
    }
  });
});

describe('isCleanLanding', () => {
  it('treats a 14-unit offset in either direction as clean', () => {
    expect(isCleanLanding(0)).toBe(true);
    expect(isCleanLanding(7.5)).toBe(true);
    expect(isCleanLanding(14)).toBe(true);
    expect(isCleanLanding(-14)).toBe(true);
    expect(isCleanLanding(-3)).toBe(true);
  });

  it('treats offsets beyond 14 units as off-centre', () => {
    expect(isCleanLanding(14.0001)).toBe(false);
    expect(isCleanLanding(-14.0001)).toBe(false);
    expect(isCleanLanding(30)).toBe(false);
    expect(isCleanLanding(-100)).toBe(false);
  });
});

describe('stackPoints', () => {
  it('adds the 8-point clean bonus on top of base points', () => {
    const parcel = STACK_PIECES.parcel;
    expect(stackPoints(parcel, 0, 0)).toBe(parcel.basePoints + 8);
    expect(stackPoints(parcel, 0, 14)).toBe(parcel.basePoints + 8);
    expect(stackPoints(parcel, 0, -14)).toBe(parcel.basePoints + 8);
    expect(stackPoints(parcel, 0, 14.1)).toBe(parcel.basePoints);
    expect(stackPoints(parcel, 0, -20)).toBe(parcel.basePoints);
  });

  it('adds two points per already-landed piece', () => {
    const book = STACK_PIECES.book;
    expect(stackPoints(book, 3, -14)).toBe(book.basePoints + 6 + 8);
    expect(stackPoints(book, 3, 20)).toBe(book.basePoints + 6);
    expect(stackPoints(book, 10, 0)).toBe(book.basePoints + 20 + 8);
  });

  it('works for every defined piece', () => {
    for (const kind of STACK_ORDER) {
      const def = STACK_PIECES[kind];
      expect(stackPoints(def, 4, 0)).toBe(def.basePoints + 8 + 8);
      expect(stackPoints(def, 4, 99)).toBe(def.basePoints + 8);
    }
    expect(stackPoints(STACK_PIECES.box, 10, 20)).toBe(STACK_PIECES.box.basePoints + 20);
  });
});

describe('formatStackLabel', () => {
  it('uses the singular unit only for a single piece', () => {
    expect(formatStackLabel(100, 1)).toBe('100 pts · 1 piece');
    expect(formatStackLabel(0, 0)).toBe('0 pts · 0 pieces');
    expect(formatStackLabel(250, 2)).toBe('250 pts · 2 pieces');
    expect(formatStackLabel(1234, 12)).toBe('1234 pts · 12 pieces');
  });

  it('always includes both score and height', () => {
    const label = formatStackLabel(42, 3);
    expect(label).toContain('42');
    expect(label).toContain('3 pieces');
    expect(label).toContain('·');
  });
});

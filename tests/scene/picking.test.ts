import { describe, expect, it } from 'vitest';
import { expandToMinSize, pick } from '../../src/scene/picking';

describe('expandToMinSize', () => {
  it('grows a small rect around its centre', () => {
    expect(expandToMinSize({ x: 100, y: 200, w: 10, h: 10 }, 44)).toEqual({ x: 83, y: 183, w: 44, h: 44 });
  });

  it('leaves a big rect alone', () => {
    expect(expandToMinSize({ x: 0, y: 0, w: 100, h: 60 }, 44)).toEqual({ x: 0, y: 0, w: 100, h: 60 });
  });

  it('grows only the short side', () => {
    expect(expandToMinSize({ x: 0, y: 0, w: 100, h: 4 }, 44)).toEqual({ x: 0, y: -20, w: 100, h: 44 });
  });
});

describe('pick', () => {
  it('hits a 10×10 rect 20 px from its centre', () => {
    const c = [{ id: 'a', rect: { x: 95, y: 95, w: 10, h: 10 }, depth: 1 }];
    expect(pick(120, 100, c)).toBe('a');
    expect(pick(100, 80, c)).toBe('a');
  });

  it('the nearer of two overlapping rects wins', () => {
    const c = [
      { id: 'far', rect: { x: 0, y: 0, w: 100, h: 100 }, depth: 5 },
      { id: 'near', rect: { x: 40, y: 40, w: 50, h: 50 }, depth: 2 },
    ];
    expect(pick(50, 50, c)).toBe('near');
    expect(pick(10, 10, c)).toBe('far');
  });

  it('a point outside every rect gives null', () => {
    const c = [{ id: 'a', rect: { x: 0, y: 0, w: 10, h: 10 }, depth: 1 }];
    expect(pick(200, 200, c)).toBeNull();
    expect(pick(0, 0, [])).toBeNull();
  });
});

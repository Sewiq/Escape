// Screen-space picking: finger → node. Pure logic, no three.
import type { ScreenRect } from './api';

export interface PickCandidate { id: string; rect: ScreenRect; depth: number }

// Grows a rect around its centre so each side is at least `min` px (touch targets ≥ 44 px).
export function expandToMinSize(rect: ScreenRect, min: number): ScreenRect {
  const w = Math.max(rect.w, min);
  const h = Math.max(rect.h, min);
  return { x: rect.x - (w - rect.w) / 2, y: rect.y - (h - rect.h) / 2, w, h };
}

// Among candidates whose (expanded) rect contains the point, the nearest one wins.
export function pick(x: number, y: number, candidates: PickCandidate[]): string | null {
  let best: PickCandidate | null = null;
  for (const c of candidates) {
    const r = expandToMinSize(c.rect, 44);
    if (x < r.x || x > r.x + r.w || y < r.y || y > r.y + r.h) continue;
    if (!best || c.depth < best.depth) best = c;
  }
  return best ? best.id : null;
}

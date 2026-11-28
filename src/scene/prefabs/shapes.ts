import * as THREE from 'three';
import { geo } from './shared';

// Flat symbol and mark shapes (about 1 unit across, centred at the origin, in the xy plane).
// The same geometry is used on the picture frames and the code lock, and on books and rug,
// so a clue always looks exactly like its counterpart.

function moon(): THREE.Shape[] {
  // Crescent: outer circle minus an offset inner circle, sampled as one polygon.
  const R = 0.5;
  const c = new THREE.Vector2(0.2, 0.14);
  const r = 0.4;
  const phi = Math.atan2(c.y, c.x);
  const pts: THREE.Vector2[] = [];
  const N = 64;
  for (let i = 0; i <= N; i++) {
    const a = phi + (i / N) * Math.PI * 2;
    const p = new THREE.Vector2(Math.cos(a) * R, Math.sin(a) * R);
    if (p.distanceTo(c) > r) pts.push(p);
  }
  const inner: THREE.Vector2[] = [];
  for (let i = 0; i <= N; i++) {
    const a = phi + (i / N) * Math.PI * 2;
    const p = new THREE.Vector2(c.x + Math.cos(a) * r, c.y + Math.sin(a) * r);
    if (p.length() < R) inner.push(p);
  }
  inner.reverse();
  return [new THREE.Shape([...pts, ...inner])];
}

function sun(): THREE.Shape[] {
  const disc = new THREE.Shape();
  disc.absarc(0, 0, 0.27, 0, Math.PI * 2, false);
  const shapes = [disc];
  const rays = 8;
  for (let i = 0; i < rays; i++) {
    const a = (i / rays) * Math.PI * 2 + Math.PI / 2;
    const w = 0.11;
    const s = new THREE.Shape();
    const p = (rr: number, da: number): [number, number] => [Math.cos(a + da) * rr, Math.sin(a + da) * rr];
    s.moveTo(...p(0.33, -w / 0.33 / 2 * 1.2));
    s.lineTo(...p(0.52, 0));
    s.lineTo(...p(0.33, w / 0.33 / 2 * 1.2));
    s.closePath();
    shapes.push(s);
  }
  return shapes;
}

function star(): THREE.Shape[] {
  const s = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const a = Math.PI / 2 + (i / 10) * Math.PI * 2;
    const rr = i % 2 === 0 ? 0.52 : 0.21;
    const x = Math.cos(a) * rr;
    const y = Math.sin(a) * rr - 0.03;
    if (i === 0) s.moveTo(x, y);
    else s.lineTo(x, y);
  }
  s.closePath();
  return [s];
}

function poly(n: number, r: number, rot: number, dy = 0): THREE.Shape[] {
  const s = new THREE.Shape();
  for (let i = 0; i < n; i++) {
    const a = rot + (i / n) * Math.PI * 2;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r + dy;
    if (i === 0) s.moveTo(x, y);
    else s.lineTo(x, y);
  }
  s.closePath();
  return [s];
}

function disc(): THREE.Shape[] {
  const s = new THREE.Shape();
  s.absarc(0, 0, 0.45, 0, Math.PI * 2, false);
  return [s];
}

const MAKERS: Record<string, () => THREE.Shape[]> = {
  moon,
  sun,
  star,
  circle: disc,
  triangle: () => poly(3, 0.55, Math.PI / 2, -0.1),
  square: () => poly(4, 0.56, Math.PI / 4),
  diamond: () => poly(4, 0.55, Math.PI / 2),
};

export const SHAPE_NAMES = Object.keys(MAKERS);

/** Flat geometry of a symbol (moon/sun/star) or mark (circle/triangle/square/diamond). */
export function shapeGeometry(name: string): THREE.BufferGeometry {
  const make = MAKERS[name] ?? disc;
  return geo(`shape:${MAKERS[name] ? name : 'circle'}`, () => new THREE.ShapeGeometry(make(), 12));
}

import * as THREE from 'three';
import { artEpoch, withArtTexture } from '../art';
import type { Palette } from '../api';
import type { Id, NodeDef } from '../../engine/types';
import { LEVELS } from '../../levels';

// ── Shared geometry ──────────────────────────────────────────────────────────
// Geometries are cached by key and shared between all prefab instances.

const geoCache = new Map<string, THREE.BufferGeometry>();

export function geo<T extends THREE.BufferGeometry>(key: string, make: () => T): T {
  let g = geoCache.get(key);
  if (!g) {
    g = make();
    geoCache.set(key, g);
  }
  return g as T;
}

const r3 = (n: number): string => n.toFixed(4);

export const box = (w: number, h: number, d: number): THREE.BufferGeometry =>
  geo(`box:${r3(w)}:${r3(h)}:${r3(d)}`, () => new THREE.BoxGeometry(w, h, d));

export const cyl = (rTop: number, rBottom: number, h: number, seg = 10): THREE.BufferGeometry =>
  geo(`cyl:${r3(rTop)}:${r3(rBottom)}:${r3(h)}:${seg}`, () => new THREE.CylinderGeometry(rTop, rBottom, h, seg));

export const sphere = (r: number, w = 8, h = 6): THREE.BufferGeometry =>
  geo(`sph:${r3(r)}:${w}:${h}`, () => new THREE.SphereGeometry(r, w, h));

export const circle = (r: number, seg = 24): THREE.BufferGeometry =>
  geo(`circ:${r3(r)}:${seg}`, () => new THREE.CircleGeometry(r, seg));

export const plane = (w: number, h: number): THREE.BufferGeometry =>
  geo(`plane:${r3(w)}:${r3(h)}`, () => new THREE.PlaneGeometry(w, h));

export const torus = (r: number, tube: number, rs = 6, ts = 20): THREE.BufferGeometry =>
  geo(`torus:${r3(r)}:${r3(tube)}:${rs}:${ts}`, () => new THREE.TorusGeometry(r, tube, rs, ts));

export function mesh(
  g: THREE.BufferGeometry,
  m: THREE.Material,
  parent: THREE.Object3D | null,
  x = 0,
  y = 0,
  z = 0,
): THREE.Mesh {
  const me = new THREE.Mesh(g, m);
  me.position.set(x, y, z);
  if (parent) parent.add(me);
  return me;
}

/** A gear outline (flat, unit thickness along z) extruded to the given depth. */
export function gearGeometry(r: number, teeth: number, depth: number): THREE.BufferGeometry {
  return geo(`gear:${r3(r)}:${teeth}:${r3(depth)}`, () => {
    const shape = new THREE.Shape();
    const inner = r * 0.8;
    const n = teeth * 4;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const rr = i % 4 === 0 || i % 4 === 1 ? r : inner;
      const x = Math.cos(a) * rr;
      const y = Math.sin(a) * rr;
      if (i === 0) shape.moveTo(x, y);
      else shape.lineTo(x, y);
    }
    shape.closePath();
    const hole = new THREE.Path();
    hole.absarc(0, 0, r * 0.22, 0, Math.PI * 2, true);
    shape.holes.push(hole);
    const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 6 });
    g.translate(0, 0, -depth / 2);
    return g;
  });
}

// ── Fake shadows ─────────────────────────────────────────────────────────────

let shadowMat: THREE.Material | null = null;

/** Dark soft ellipse on the floor under standing furniture (no real shadows). */
export function floorShadow(parent: THREE.Object3D, w: number, d: number, palette: Palette): THREE.Mesh {
  if (!shadowMat) {
    // alphaMap reads the green channel of linear data: an opaque greyscale blob, white centre to
    // black edge, kept dark well past the furniture's footprint so the rim actually shows.
    const tex = canvasTexture('shadow', 64, 64, (c, s) => {
      const g = c.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
      g.addColorStop(0, 'rgb(255,255,255)');
      g.addColorStop(0.55, 'rgb(230,230,230)');
      g.addColorStop(0.8, 'rgb(120,120,120)');
      g.addColorStop(1, 'rgb(0,0,0)');
      c.fillStyle = g;
      c.fillRect(0, 0, s, s);
    });
    if (tex) tex.colorSpace = THREE.NoColorSpace;
    shadowMat = new THREE.MeshBasicMaterial({
      color: palette.shadow,
      transparent: true,
      opacity: tex ? 0.6 : 0.3,
      depthWrite: false,
      ...(tex ? { alphaMap: tex } : {}),
    });
  }
  const m = new THREE.Mesh(plane(1, 1), shadowMat);
  m.rotation.x = -Math.PI / 2;
  // The blob reaches past the footprint (w × d) so its soft rim shows around the furniture.
  m.scale.set(w * 1.3, d * 1.6, 1);
  m.position.y = 0.003;
  m.renderOrder = -1;
  parent.add(m);
  return m;
}

// ── Canvas textures (browser only; Node falls back to flat colours) ──────────

export type Draw = (ctx: CanvasRenderingContext2D, w: number, h: number) => void;

export function hasCanvas(): boolean {
  if (typeof document === 'undefined' || typeof document.createElement !== 'function') return false;
  try {
    const c = document.createElement('canvas');
    return typeof c.getContext === 'function' && c.getContext('2d') !== null;
  } catch {
    return false;
  }
}

const texCache = new Map<string, THREE.Texture | null>();

export function canvasTexture(key: string, w: number, h: number, draw: Draw): THREE.Texture | null {
  if (texCache.has(key)) return texCache.get(key) ?? null;
  let tex: THREE.Texture | null = null;
  if (hasCanvas()) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d');
    if (ctx) {
      draw(ctx, w, h);
      tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 4;
    }
  }
  texCache.set(key, tex);
  return tex;
}

const texMatCache = new Map<string, THREE.Material>();

/**
 * Material showing a canvas drawing. `glow` (0..1) adds the drawing as emissive light so that
 * clue surfaces stay readable in a dim evening room.
 */
export function texMat(
  key: string,
  palette: Palette,
  fallback: number,
  w: number,
  h: number,
  draw: Draw,
  opts?: { glow?: number; transparent?: boolean },
): THREE.Material {
  const k = `${key}|${opts?.glow ?? 0}|${opts?.transparent ?? false}`;
  const cached = texMatCache.get(k);
  if (cached) return cached;
  const tex = canvasTexture(key, w, h, draw);
  let m: THREE.Material;
  if (!tex) {
    m = palette.mat(fallback);
  } else {
    const glow = opts?.glow ?? 0;
    m = new THREE.MeshStandardMaterial({
      map: tex,
      roughness: 0.9,
      metalness: 0,
      flatShading: true,
      transparent: opts?.transparent ?? false,
      ...(glow > 0 ? { emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: glow } : {}),
    });
  }
  texMatCache.set(k, m);
  return m;
}

export const hex = (n: number): string => `#${n.toString(16).padStart(6, '0')}`;

export type ArtDraw = (c: CanvasRenderingContext2D, w: number, h: number, img: CanvasImageSource) => void;

const artMats = new Map<string, THREE.Material>();

/**
 * `drawn` (a code-drawn canvas material) until the generated image `url` has loaded; then a copy
 * whose canvas is redrawn by `draw` on top of that image, so letters, numbers and clue marks stay
 * code-drawn over generated artwork. Without `url`, a canvas or a usable image it stays `drawn`.
 */
export function artTexMat(
  key: string, drawn: THREE.Material, url: string | undefined, w: number, h: number, draw: ArtDraw,
): THREE.Material {
  if (!url) return drawn;
  const k = `${key}|${url}|${artEpoch()}`;
  const cached = artMats.get(k);
  if (cached) return cached;
  const mat = drawn.clone() as THREE.MeshStandardMaterial;
  mat.userData.art = url;
  artMats.set(k, mat);
  withArtTexture(url, (tex) => {
    const img = tex.image as CanvasImageSource | undefined;
    if (!img || !hasCanvas()) return;
    try {
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      const ctx = c.getContext('2d');
      if (!ctx) return;
      draw(ctx, w, h, img);
      const out = new THREE.CanvasTexture(c);
      out.colorSpace = THREE.SRGBColorSpace;
      out.anisotropy = 4;
      mat.map = out;
      if (mat.emissiveMap) mat.emissiveMap = out;
      mat.userData.artApplied = true;
      mat.needsUpdate = true;
    } catch {
      // an image the canvas cannot draw keeps the code-drawn version
    }
  });
  return mat;
}

// ── Animation ────────────────────────────────────────────────────────────────

export const easeInOut = (k: number): number => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
export const easeOut = (k: number): number => 1 - Math.pow(1 - k, 3);

interface Tween {
  dur: number;
  t: number;
  apply(k: number): void;
  done?: () => void;
}

/** Tiny tween runner shared by all prefabs. Every animation is ≤ 700 ms. */
export class Animator {
  private list: Tween[] = [];

  add(dur: number, apply: (k: number) => void, done?: () => void): void {
    const t: Tween = { dur: Math.min(dur, 700), t: 0, apply };
    if (done) t.done = done;
    this.list.push(t);
  }

  /** Animate a number from its current value to `to`. */
  to(get: () => number, set: (v: number) => void, to: number, dur: number, done?: () => void, ease = easeInOut): void {
    const from = get();
    this.add(dur, (k) => set(from + (to - from) * ease(k)), done);
  }

  update(dtMs: number): boolean {
    if (this.list.length === 0) return false;
    const finished: Tween[] = [];
    for (const tw of this.list) {
      tw.t += Math.max(0, dtMs);
      const k = Math.min(1, tw.t / tw.dur);
      tw.apply(k);
      if (k >= 1) finished.push(tw);
    }
    if (finished.length > 0) {
      this.list = this.list.filter((tw) => !finished.includes(tw));
      for (const tw of finished) tw.done?.();
    }
    return this.list.length > 0;
  }

  /**
   * Finish running tweens at once (used by setState): each jumps to its end state and its
   * `done` fires exactly once. Tweens chained from a `done` are finished too.
   */
  clear(): void {
    for (let guard = 0; this.list.length > 0 && guard < 100; guard++) {
      const pending = this.list;
      this.list = [];
      for (const tw of pending) {
        tw.apply(1);
        tw.done?.();
      }
    }
    this.list = [];
  }

  get busy(): boolean {
    return this.list.length > 0;
  }
}

/** Returns a callback that fires `done` after it has been called `n` times. */
export function after(n: number, done: () => void): () => void {
  let left = n;
  if (left <= 0) {
    done();
    return () => {};
  }
  return () => {
    left -= 1;
    if (left === 0) done();
  };
}

/** Short horizontal shake of `obj` around x = 0 (use an inner group, never the instance root). */
export function shake(anim: Animator, obj: THREE.Object3D, done: () => void, amp = 0.012): void {
  anim.add(
    320,
    (k) => {
      obj.position.x = k >= 1 ? 0 : Math.sin(k * Math.PI * 7) * amp * (1 - k);
    },
    done,
  );
}

// ── Level lookups ────────────────────────────────────────────────────────────

/**
 * The sequence mechanism a prefab animates: its own, or that of its `prefab: 'none'` child
 * (e.g. the machine's levers), looked up in the registered levels.
 */
export function sequenceFor(node: NodeDef): { id: Id; parts: Id[]; order: Id[] } | null {
  if (node.mechanism.kind === 'sequence') return { id: node.id, parts: node.mechanism.parts, order: node.mechanism.order };
  for (const level of LEVELS) {
    if (!level.nodes.some((n) => n.id === node.id)) continue;
    const child = level.nodes.find((n) => n.parent === node.id && n.mechanism.kind === 'sequence');
    if (child && child.mechanism.kind === 'sequence') {
      return { id: child.id, parts: child.mechanism.parts, order: child.mechanism.order };
    }
  }
  return null;
}

/** Id of the node's `prefab: 'none'` child with the given mechanism kind, looked up in the registered levels. */
export function childIdFor(node: NodeDef, kind: NodeDef['mechanism']['kind']): Id | null {
  for (const level of LEVELS) {
    if (!level.nodes.some((n) => n.id === node.id)) continue;
    const child = level.nodes.find((n) => n.parent === node.id && n.prefab === 'none' && n.mechanism.kind === kind);
    if (child) return child.id;
  }
  return null;
}

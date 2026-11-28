// Generated artwork: which images exist (src/art-manifest.ts, written by `npm run art`) and how
// they load. Every user falls back to its code-drawn version when an image is missing.
import * as THREE from 'three';
import { ART } from '../art-manifest';

export interface ArtManifest {
  items: Partial<Record<string, string>>;
  paintings: Partial<Record<number, string>>;
  textures: Partial<Record<'floor' | 'wall' | 'wood', string>>;
  images: Partial<Record<'clock-face' | 'blueprint-paper', string>>;
}

/** Loads a texture and calls back once it is ready; never calls back when loading is impossible. */
export type TextureLoad = (url: string, ready: (tex: THREE.Texture) => void) => void;

const browserLoad: TextureLoad = (url, ready) => {
  if (typeof document === 'undefined' || typeof Image === 'undefined') return; // Node: flat colours
  new THREE.TextureLoader().load(url, ready, undefined, () => {
    // a missing file (e.g. offline before precaching) keeps the code-drawn fallback
  });
};

let manifest: ArtManifest = ART;
let epoch = 0;
let loadFn: TextureLoad = browserLoad;
const listeners = new Set<() => void>();
const cache = new Map<string, { tex: THREE.Texture | null; waiting: ((tex: THREE.Texture) => void)[] }>();

export function artManifest(): ArtManifest {
  return manifest;
}

/** Changes whenever setArt runs: part of the cache keys of materials that hold art textures. */
export function artEpoch(): number {
  return epoch;
}

/** Tests: replace the manifest and/or the loader. Clears the texture cache. */
export function setArt(next: { manifest?: ArtManifest; load?: TextureLoad }): void {
  if (next.manifest) manifest = next.manifest;
  if (next.load) loadFn = next.load;
  cache.clear();
  epoch++;
}

/** Restores the generated manifest and the browser loader. */
export function resetArt(): void {
  setArt({ manifest: ART, load: browserLoad });
}

/** Called once each time a texture finishes loading (the scene renders one more frame). */
export function onArtLoaded(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/**
 * Hands the texture for `url` to `apply`: at once when it is already loaded (no extra frame needed,
 * the caller is building the scene), otherwise when it arrives, followed by one onArtLoaded call.
 * `prepare` configures a freshly loaded texture once (wrapping, colour space, filtering).
 */
export function withArtTexture(
  url: string,
  apply: (tex: THREE.Texture) => void,
  prepare?: (tex: THREE.Texture) => void,
): void {
  let entry = cache.get(url);
  if (entry?.tex) {
    apply(entry.tex);
    return;
  }
  if (entry) {
    entry.waiting.push(apply);
    return;
  }
  const fresh: { tex: THREE.Texture | null; waiting: ((tex: THREE.Texture) => void)[] } = { tex: null, waiting: [apply] };
  entry = fresh;
  cache.set(url, fresh);
  loadFn(url, (tex) => {
    if (cache.get(url) !== fresh) return; // the art was reset meanwhile
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8; // three clamps to what the GPU supports
    tex.generateMipmaps = true;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    prepare?.(tex);
    tex.needsUpdate = true;
    fresh.tex = tex;
    const waiting = fresh.waiting;
    fresh.waiting = [];
    for (const fn of waiting) fn(tex);
    for (const fn of [...listeners]) fn();
  });
}

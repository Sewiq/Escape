import { afterEach, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { ART } from '../../src/art-manifest';
import { watchmaker } from '../../src/levels/watchmaker';
import { onArtLoaded, resetArt, setArt, type ArtManifest } from '../../src/scene/art';
import { createPalette } from '../../src/scene/palette';
import { getPrefab } from '../../src/scene/prefabs';
import '../../src/scene/prefabs/all';
import { generatedPainting } from '../../src/scene/prefabs/picture';
import { buildRoom, SURFACE_TILE } from '../../src/scene/roomBuilder';

// The game uses a generated image only where src/art-manifest.ts lists one, and draws the rest.

const palette = createPalette();
const empty: ArtManifest = { items: {}, paintings: {}, textures: {}, images: {} };
const pictures = watchmaker.nodes.filter((n) => n.prefab === 'picture');
const named = (o: THREE.Object3D, name: string): THREE.Object3D[] => {
  const out: THREE.Object3D[] = [];
  o.traverse((c) => {
    if (c.name === name) out.push(c);
  });
  return out;
};
const floorOf = (room: THREE.Object3D): THREE.Mesh => {
  let floor: THREE.Mesh | null = null;
  room.traverse((o) => {
    if (o.userData.surface === 'floor') floor = o as THREE.Mesh;
  });
  if (!floor) throw new Error('no floor');
  return floor;
};
/** A loader that hands out textures when the test says so. */
function deferredLoader(): { load: (url: string, ready: (t: THREE.Texture) => void) => void; urls: string[]; finish(): void } {
  const pending: { url: string; ready: (t: THREE.Texture) => void }[] = [];
  return {
    urls: [],
    load(url, ready) {
      this.urls.push(url);
      pending.push({ url, ready });
    },
    finish() {
      for (const p of pending.splice(0)) p.ready(new THREE.Texture());
    },
  };
}

afterEach(() => resetArt());

describe('paintings: all or nothing', () => {
  const all: ArtManifest = { ...empty, paintings: { 2: 'art/painting-2.jpg', 3: 'art/painting-3.jpg', 5: 'art/painting-5.jpg' } };
  const partial: ArtManifest = { ...empty, paintings: { 3: 'art/painting-3.jpg', 5: 'art/painting-5.jpg' } };

  it('every picture gets the painting for its own bird count when all counts have one', () => {
    for (const n of pictures) expect(generatedPainting(n, all)).toBe(`art/painting-${n.params!.birds}.jpg`);
  });

  it('no picture gets one when any count is missing, even those whose painting exists', () => {
    for (const n of pictures) expect(generatedPainting(n, partial)).toBeNull();
  });

  it('today (painting-2 missing) all three pictures stay code-drawn', () => {
    expect(new Set(pictures.map((n) => n.params!.birds))).toEqual(new Set([2, 3, 5]));
    for (const n of pictures) expect(generatedPainting(n, ART)).toBeNull();
  });

  it('a generated painting keeps params.birds as the truth: userData and one bird marker per bird', () => {
    const loader = deferredLoader();
    setArt({ manifest: all, load: loader.load.bind(loader) });
    for (const n of pictures) {
      const inst = getPrefab('picture')(n, palette);
      expect(inst.object.userData.birds).toBe(n.params!.birds);
      const birds = named(inst.object, 'bird');
      expect(birds.length).toBe(n.params!.birds);
      expect(birds.every((b) => !(b instanceof THREE.Mesh))).toBe(true); // painted, not drawn
      const arts: string[] = [];
      inst.object.traverse((o) => {
        if (o instanceof THREE.Mesh && (o.material as THREE.Material).userData.art) arts.push((o.material as THREE.Material).userData.art);
      });
      expect(arts).toEqual([`art/painting-${n.params!.birds}.jpg`]);
    }
  });

  it('with an incomplete set the pictures draw their birds as meshes and load no image', () => {
    const loader = deferredLoader();
    setArt({ manifest: partial, load: loader.load.bind(loader) });
    for (const n of pictures) {
      const inst = getPrefab('picture')(n, palette);
      expect(inst.object.userData.birds).toBe(n.params!.birds);
      expect(named(inst.object, 'bird').filter((b) => b instanceof THREE.Mesh).length).toBe(n.params!.birds);
    }
    expect(loader.urls).toEqual([]);
  });
});

describe('floor', () => {
  it('without a texture: the flat palette colour, as before', () => {
    setArt({ manifest: empty });
    const room = buildRoom(watchmaker, 'hall', palette, []);
    const floor = floorOf(room.group);
    expect(floor.material).toBe(palette.mat(palette.floor));
    expect((floor.material as THREE.MeshStandardMaterial).map).toBeNull();
  });

  it('with a texture: tiled at real-world scale, sRGB, mipmapped, anisotropic', () => {
    const loader = deferredLoader();
    setArt({ manifest: { ...empty, textures: { floor: 'art/tex-floor.jpg' } }, load: loader.load.bind(loader) });
    const room = buildRoom(watchmaker, 'study', palette, []);
    const floor = floorOf(room.group);
    const mat = floor.material as THREE.MeshStandardMaterial;
    expect(mat.map).toBeNull(); // flat colour until the image has arrived
    expect(mat.color.getHex()).toBe(palette.floor);
    loader.finish();
    const tex = mat.map!;
    expect(tex).toBeInstanceOf(THREE.Texture);
    expect(tex.colorSpace).toBe(THREE.SRGBColorSpace);
    expect(tex.wrapS).toBe(THREE.RepeatWrapping);
    expect(tex.wrapT).toBe(THREE.RepeatWrapping);
    expect(tex.generateMipmaps).toBe(true);
    expect(tex.minFilter).toBe(THREE.LinearMipmapLinearFilter);
    expect(tex.anisotropy).toBeGreaterThanOrEqual(4);
    // one repeat per SURFACE_TILE.floor metres: planks (a tenth of the image) 12–15 cm wide
    expect(SURFACE_TILE.floor / 10).toBeGreaterThanOrEqual(0.12);
    expect(SURFACE_TILE.floor / 10).toBeLessThanOrEqual(0.15);
    const uv = floor.geometry.getAttribute('uv');
    const us = Array.from({ length: uv.count }, (_, i) => uv.getX(i));
    const vs = Array.from({ length: uv.count }, (_, i) => uv.getY(i));
    const [w, , d] = watchmaker.rooms.find((r) => r.id === 'study')!.size;
    expect(Math.max(...us) - Math.min(...us)).toBeCloseTo(w / SURFACE_TILE.floor, 5);
    expect(Math.max(...vs) - Math.min(...vs)).toBeCloseTo(d / SURFACE_TILE.floor, 5);
  });

  it('a texture finishing loading asks for exactly one frame, however many rooms wait for it', () => {
    const loader = deferredLoader();
    setArt({ manifest: { ...empty, textures: { floor: 'art/tex-floor.jpg' } }, load: loader.load.bind(loader) });
    let frames = 0;
    const off = onArtLoaded(() => frames++);
    buildRoom(watchmaker, 'hall', palette, []);
    buildRoom(watchmaker, 'study', palette, []);
    expect(loader.urls).toEqual(['art/tex-floor.jpg']); // loaded once, shared
    expect(frames).toBe(0);
    loader.finish();
    expect(frames).toBe(1);
    // already loaded: a later room gets it at once, without another frame request
    const later = floorOf(buildRoom(watchmaker, 'workshop', palette, []).group);
    expect((later.material as THREE.MeshStandardMaterial).map).not.toBeNull();
    expect(frames).toBe(1);
    off();
  });
});

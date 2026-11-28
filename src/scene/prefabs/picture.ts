import * as THREE from 'three';
import type { NodeDef } from '../../engine/types';
import { LEVELS } from '../../levels';
import type { Palette, Prefab } from '../api';
import { artEpoch, artManifest, withArtTexture, type ArtManifest } from '../art';
import { registerPrefab } from './index';
import { shapeGeometry } from './shapes';
import { Animator, box, cyl, geo, mesh, shake, texMat } from './shared';

// Framed landscape, hung with its centre on the wall at the anchor. Frame 0.56 × 0.5 m.
// params.birds: number of bird silhouettes in the sky (large, dark, well apart, countable).
// params.symbol: moon | sun | star, shown as a brass emblem on a plaque on the bottom rail —
// the very same geometry as above the code lock's wheels.
// The canvas is a generated painting (art/painting-<birds>.png) only when one exists for EVERY bird
// count used by the level's pictures, so the pictures never mix two styles; otherwise all of them
// are drawn in code. Either way params.birds stays the truth: root.userData.birds carries it, and one
// object named 'bird' stands for each bird (a mesh when drawn, a bare marker on a generated image).

const PW = 0.46; // painting width
const PH = 0.34; // painting height

function birdGeometry(): THREE.BufferGeometry {
  return geo('bird', () => {
    const pts: [number, number][] = [
      [-0.5, 0.22], [-0.32, 0.3], [-0.12, 0.1], [0, 0.02], [0.12, 0.1], [0.32, 0.3], [0.5, 0.22],
      [0.3, 0.17], [0.08, -0.07], [0, -0.14], [-0.08, -0.07], [-0.3, 0.17],
    ];
    return new THREE.ShapeGeometry(new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y))));
  });
}

// Normalised sky positions (x, y in -0.5..0.5 of the painting), spread out so that birds never touch.
const SPOTS: [number, number][] = [
  [-0.3, 0.3], [0.05, 0.36], [0.32, 0.24], [-0.08, 0.14], [0.22, 0.02], [-0.36, 0.06], [0.38, 0.38],
];
const ORDER: Record<number, number[]> = {
  1: [1],
  2: [0, 4],
  3: [0, 2, 3],
  4: [0, 1, 2, 5],
  5: [0, 1, 2, 3, 4],
  6: [0, 1, 2, 3, 4, 5],
  7: [0, 1, 2, 3, 4, 5, 6],
};

const HILLS: Record<string, [number, number, number]> = {
  moon: [0.62, 0.7, 0.58],
  sun: [0.7, 0.6, 0.66],
  star: [0.6, 0.66, 0.72],
};

const birdsOf = (node: NodeDef): number => Math.max(0, Math.min(7, Math.round(Number(node.params?.birds ?? 0))));

/**
 * URL of the generated painting for this picture, or null when the code-drawn one is used: null
 * unless the manifest has a painting for every distinct bird count among the pictures of the
 * node's level (all or nothing).
 */
export function generatedPainting(node: NodeDef, manifest: ArtManifest = artManifest()): string | null {
  const level = LEVELS.find((l) => l.nodes.some((n) => n.id === node.id));
  const pictures = level ? level.nodes.filter((n) => n.prefab === 'picture') : [node];
  const counts = new Set(pictures.map(birdsOf));
  for (const c of counts) if (!manifest.paintings[c]) return null;
  return manifest.paintings[birdsOf(node)] ?? null;
}

const imageMats = new Map<string, THREE.MeshStandardMaterial>();

// The generated painting with the same evening glow as the drawn canvas; plain sand until it loads.
function imageMat(url: string): THREE.Material {
  const key = `${url}|${artEpoch()}`;
  let m = imageMats.get(key);
  if (!m) {
    const mat = new THREE.MeshStandardMaterial({ color: 0xe9c48f, roughness: 0.9, metalness: 0, flatShading: true });
    mat.userData.art = url;
    imageMats.set(key, mat);
    withArtTexture(url, (tex) => {
      mat.map = tex;
      mat.color.setHex(0xffffff);
      mat.emissive.setHex(0xffffff);
      mat.emissiveMap = tex;
      mat.emissiveIntensity = 0.3;
      mat.needsUpdate = true;
    });
    m = mat;
  }
  return m;
}

export const picture: Prefab = (node, palette) => {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const birds = birdsOf(node);
  root.userData.birds = birds;
  const generated = generatedPainting(node);
  const symbol = String(node.params?.symbol ?? 'moon');
  const hills = HILLS[symbol] ?? HILLS.moon!;

  const dark = palette.mat(palette.woodDark);
  const brass = palette.mat(palette.brass, { metallic: true });

  // frame: four rails, the bottom one wider to carry the plaque
  mesh(box(0.56, 0.05, 0.04), dark, body, 0, PH / 2 + 0.025, 0.02);
  mesh(box(0.56, 0.11, 0.04), dark, body, 0, -PH / 2 - 0.055, 0.02);
  mesh(box(0.05, PH, 0.04), dark, body, -PW / 2 - 0.025, 0, 0.02);
  mesh(box(0.05, PH, 0.04), dark, body, PW / 2 + 0.025, 0, 0.02);
  // gilded inner lip
  mesh(box(PW + 0.02, 0.012, 0.045), brass, body, 0, PH / 2 + 0.002, 0.02);
  mesh(box(PW + 0.02, 0.012, 0.045), brass, body, 0, -PH / 2 - 0.002, 0.02);

  // canvas and birds
  if (generated) {
    mesh(paintGeometry(), imageMat(generated), body, 0, 0, 0.006);
    for (const i of ORDER[birds] ?? []) {
      const marker = new THREE.Object3D(); // the bird itself is painted on the image
      marker.name = 'bird';
      marker.position.set(SPOTS[i]![0] * PW, SPOTS[i]![1] * PH, 0.012);
      body.add(marker);
    }
  } else {
    drawnCanvas(body, palette, symbol, hills, birds);
  }

  // plaque with the symbol
  mesh(box(0.13, 0.085, 0.01), palette.mat(palette.shadow), body, 0, -PH / 2 - 0.055, 0.045);
  const sym = mesh(shapeGeometry(symbol), brass, body, 0, -PH / 2 - 0.055, 0.051);
  sym.name = 'symbol';
  sym.scale.set(0.07, 0.07, 1);
  // hanging wire hint: small nail head above
  mesh(cyl(0.008, 0.008, 0.01, 6), brass, body, 0, PH / 2 + 0.09, 0.005).rotation.x = Math.PI / 2;

  const anim = new Animator();
  return {
    object: root,
    setState: () => {},
    onEvent(e, done) {
      if (e.type === 'rejected') shake(anim, body, done, 0.006);
      else done();
    },
    update: (dt) => anim.update(dt),
  };
};

// The code-drawn landscape with bird meshes, used whenever the generated set is incomplete.
function drawnCanvas(
  body: THREE.Group, palette: Palette, symbol: string, hills: [number, number, number], birds: number,
): void {
  const paint = texMat(`painting:${symbol}`, palette, 0xe9c48f, 512, 380, (c, w, h) => {
    const sky = c.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#f6dcae');
    sky.addColorStop(0.65, '#efc58e');
    sky.addColorStop(1, '#e2a873');
    c.fillStyle = sky;
    c.fillRect(0, 0, w, h);
    const band = (y0: number, col: string, amp: number, ph: number): void => {
      c.fillStyle = col;
      c.beginPath();
      c.moveTo(0, h);
      for (let x = 0; x <= w; x += 8) c.lineTo(x, h * y0 + Math.sin(x / w * Math.PI * 2 + ph) * amp * h);
      c.lineTo(w, h);
      c.closePath();
      c.fill();
    };
    band(hills[0], '#b98a5c', 0.05, 1);
    band(hills[1], '#8e6a45', 0.04, 3);
    band(hills[2] + 0.18, '#6c5034', 0.03, 5);
  }, { glow: 0.3 });
  mesh(paintGeometry(), paint, body, 0, 0, 0.006);

  const birdMat = palette.mat(0x24180f);
  for (const i of ORDER[birds] ?? []) {
    const [nx, ny] = SPOTS[i]!;
    const b = mesh(birdGeometry(), birdMat, body, nx * PW, ny * PH, 0.012);
    b.name = 'bird';
    const s = 0.075 + ((i * 37) % 3) * 0.006;
    b.scale.set(s, s, 1);
    b.rotation.z = ((i % 3) - 1) * 0.12;
  }
}

function paintGeometry(): THREE.BufferGeometry {
  return geo('painting-plane', () => new THREE.PlaneGeometry(PW, PH));
}

registerPrefab('picture', picture);

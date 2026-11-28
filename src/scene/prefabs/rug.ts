import * as THREE from 'three';
import type { ColorId, Prefab } from '../api';
import { registerPrefab } from './index';
import { shapeGeometry } from './shapes';
import { Animator, box, mesh } from './shared';

// Floor rug, 2.2 × 1.3 m, centred on the anchor. Four broad stripes run front to back and are read
// left to right (−x → +x) in the order of params.stripes; each stripe carries its mark
// (params.marks[colour]) twice, in cream, so the order does not depend on colour vision.

const W = 2.2;
const D = 1.3;

export const rug: Prefab = (node, palette) => {
  const root = new THREE.Group();
  const stripes = Array.isArray(node.params?.stripes) ? (node.params.stripes as unknown[]).map(String) : [];
  const marks = (node.params?.marks ?? {}) as Record<string, string>;

  const border = palette.mat(palette.woodDark);
  const cream = palette.mat(palette.paper);
  const edge = palette.mat(palette.wallTrim);

  mesh(box(W, 0.012, D), border, root, 0, 0.006, 0);
  mesh(box(W - 0.08, 0.004, D - 0.08), edge, root, 0, 0.0125, 0);
  // fringe on the short ends
  for (const sx of [-1, 1]) {
    for (let i = 0; i < 12; i++) {
      mesh(box(0.06, 0.004, 0.025), cream, root, sx * (W / 2 + 0.03), 0.004, -D / 2 + 0.08 + i * ((D - 0.16) / 11));
    }
  }

  const n = Math.max(1, stripes.length);
  const inner = W - 0.24;
  const sw = inner / n;
  stripes.forEach((col, i) => {
    const color = palette.book[col as ColorId] ?? palette.bookNeutral;
    const x = -inner / 2 + sw * (i + 0.5);
    mesh(box(sw - 0.05, 0.004, D - 0.2), palette.mat(color), root, x, 0.016, 0);
    const mark = marks[col];
    if (mark) {
      for (const z of [-0.27, 0.27]) {
        const m = mesh(shapeGeometry(mark), cream, root, x, 0.0195, z);
        m.rotation.x = -Math.PI / 2;
        m.scale.set(0.24, 0.24, 1);
      }
    }
  });

  const anim = new Animator();
  return {
    object: root,
    setState: () => {},
    onEvent: (_e, done) => done(),
    update: (dt) => anim.update(dt),
  };
};

registerPrefab('rug', rug);

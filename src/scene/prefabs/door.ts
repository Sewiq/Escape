import * as THREE from 'three';
import type { Prefab } from '../api';
import { registerPrefab } from './index';
import { Animator, box, cyl, mesh, shake, sphere } from './shared';

// Panelled door, 1.0 m wide (frame), 2.15 m tall, anchored at the bottom centre on the wall plane.
// `solved` (unlocked) swings it ajar; `rejected` rattles it.

const W = 0.86; // leaf width
const H = 2.0; // leaf height
const AJAR = -0.55; // radians; negative swings the free edge into the room

export const door: Prefab = (node, palette) => {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const dark = palette.mat(palette.woodDark);
  const wood = palette.mat(palette.wood);
  const light = palette.mat(palette.woodLight);
  const brass = palette.mat(palette.brass, { metallic: true });

  // frame (architrave) and the dark opening behind the leaf
  mesh(box(0.07, H + 0.08, 0.06), dark, body, -(W / 2 + 0.035), (H + 0.08) / 2, 0.03);
  mesh(box(0.07, H + 0.08, 0.06), dark, body, W / 2 + 0.035, (H + 0.08) / 2, 0.03);
  mesh(box(W + 0.14 + 0.06, 0.1, 0.07), dark, body, 0, H + 0.08 + 0.05 - 0.02, 0.035);
  mesh(box(W, H, 0.01), palette.mat(palette.shadow), body, 0, H / 2, 0.004);

  // leaf, hinged on the left edge
  const pivot = new THREE.Group();
  pivot.position.set(-W / 2, 0, 0.03);
  body.add(pivot);
  const leaf = new THREE.Group();
  leaf.position.x = W / 2;
  pivot.add(leaf);
  mesh(box(W - 0.01, H - 0.01, 0.045), wood, leaf, 0, H / 2, 0);
  // four raised panels
  const pw = 0.3;
  for (const [x, y, h] of [
    [-0.18, 1.45, 0.7],
    [0.18, 1.45, 0.7],
    [-0.18, 0.5, 0.62],
    [0.18, 0.5, 0.62],
  ] as const) {
    mesh(box(pw, h, 0.02), light, leaf, x, y, 0.028);
    mesh(box(pw - 0.07, h - 0.07, 0.02), wood, leaf, x, y, 0.038);
  }
  // knob, rose and key plate
  const rose = mesh(cyl(0.04, 0.04, 0.012, 12), brass, leaf, W / 2 - 0.1, 1.0, 0.03);
  rose.rotation.x = Math.PI / 2;
  mesh(sphere(0.035, 10, 8), brass, leaf, W / 2 - 0.1, 1.0, 0.07);
  mesh(box(0.035, 0.09, 0.008), brass, leaf, W / 2 - 0.1, 0.89, 0.028);
  mesh(box(0.012, 0.03, 0.01), palette.mat(palette.shadow), leaf, W / 2 - 0.1, 0.885, 0.032);
  // hinges
  for (const y of [0.3, H - 0.3]) mesh(cyl(0.014, 0.014, 0.12, 6), brass, leaf, -W / 2 + 0.005, y, 0.03);

  const anim = new Animator();
  const setOpen = (open: boolean): void => {
    pivot.rotation.y = open ? AJAR : 0;
  };

  return {
    object: root,
    setState(solved) {
      anim.clear();
      body.position.x = 0;
      // Only key doors have a meaningful "solved" (unlocked) state.
      setOpen(solved && node.mechanism.kind === 'door' && node.mechanism.key !== undefined);
    },
    onEvent(e, done) {
      if (e.type === 'solved') {
        anim.to(() => pivot.rotation.y, (v) => (pivot.rotation.y = v), AJAR, 650, done);
      } else if (e.type === 'rejected') {
        shake(anim, body, done, 0.008);
      } else {
        done();
      }
    },
    update: (dt) => anim.update(dt),
  };
};

registerPrefab('door', door);

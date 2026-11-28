import * as THREE from 'three';
import type { Prefab } from '../api';
import { registerPrefab } from './index';
import { box, cyl, floorShadow, mesh, sphere } from './shared';

// Writing desk, 1.2 m wide, 0.76 m tall (top surface), 0.6 m deep. Decor; the blueprint stands on it.

export const desk: Prefab = (_node, palette) => {
  const root = new THREE.Group();
  floorShadow(root, 1.4, 0.8, palette);
  const wood = palette.mat(palette.wood);
  const dark = palette.mat(palette.woodDark);
  const light = palette.mat(palette.woodLight);
  const brass = palette.mat(palette.brass, { metallic: true });

  mesh(box(1.2, 0.04, 0.6), dark, root, 0, 0.74, 0);
  mesh(box(1.12, 0.006, 0.52), palette.mat(0x3f5a3a), root, 0, 0.763, 0.0); // leather inlay
  // right pedestal with drawers
  mesh(box(0.4, 0.66, 0.54), wood, root, 0.38, 0.39, 0);
  for (const y of [0.6, 0.4, 0.2]) {
    mesh(box(0.34, 0.16, 0.02), light, root, 0.38, y, 0.275);
    mesh(sphere(0.016, 6, 4), brass, root, 0.38, y, 0.292);
  }
  // left legs and apron
  for (const z of [-0.25, 0.25]) mesh(box(0.05, 0.72, 0.05), wood, root, -0.56, 0.36, z);
  mesh(box(0.76, 0.08, 0.02), wood, root, -0.18, 0.68, 0.27);
  mesh(box(0.76, 0.08, 0.02), wood, root, -0.18, 0.68, -0.27);
  // inkwell, quill and a stack of books on the back corners (centre stays free for the blueprint)
  mesh(cyl(0.035, 0.04, 0.05, 8), palette.mat(palette.night), root, -0.45, 0.785, -0.15);
  const quill = mesh(box(0.008, 0.18, 0.004), palette.mat(palette.paper), root, -0.43, 0.86, -0.15);
  quill.rotation.z = -0.4;
  // muted covers, so they are never mistaken for the four puzzle books in the bookcase
  [0x7a4a3a, palette.bookNeutral, 0x5a6a4a].forEach((c, i) => {
    const b = mesh(box(0.24 - i * 0.02, 0.045, 0.17), palette.mat(c), root, 0.42, 0.785 + i * 0.045, -0.12);
    b.rotation.y = 0.1 * (i - 1);
  });
  return { object: root };
};

registerPrefab('desk', desk);

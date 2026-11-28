import * as THREE from 'three';
import type { Prefab } from '../api';
import { registerPrefab } from './index';
import { box, cyl, floorShadow, gearGeometry, mesh } from './shared';

// Workbench, 1.3 m wide, 0.9 m tall, 0.6 m deep, with a pegboard of tools behind it. Decor.

export const workbench: Prefab = (_node, palette) => {
  const root = new THREE.Group();
  floorShadow(root, 1.5, 0.8, palette);
  const wood = palette.mat(palette.woodLight);
  const dark = palette.mat(palette.woodDark);
  const iron = palette.mat(palette.iron, { metallic: true });
  const brass = palette.mat(palette.brass, { metallic: true });

  mesh(box(1.3, 0.07, 0.6), wood, root, 0, 0.865, 0);
  for (const x of [-0.6, 0.6]) for (const z of [-0.25, 0.25]) mesh(box(0.07, 0.83, 0.07), dark, root, x, 0.415, z);
  mesh(box(1.2, 0.03, 0.5), dark, root, 0, 0.2, 0);
  // crates on the lower shelf
  mesh(box(0.35, 0.22, 0.3), palette.mat(palette.wood), root, -0.3, 0.325, 0);
  mesh(box(0.25, 0.16, 0.25), palette.mat(palette.wood), root, 0.25, 0.295, 0.03);
  // vice
  mesh(box(0.14, 0.08, 0.12), iron, root, 0.52, 0.94, 0.25);
  const screw = mesh(cyl(0.01, 0.01, 0.2, 6), iron, root, 0.52, 0.94, 0.36);
  screw.rotation.x = Math.PI / 2;
  // tools and parts on the top
  const hammerHead = mesh(box(0.1, 0.035, 0.035), iron, root, -0.2, 0.92, 0.1);
  hammerHead.rotation.y = 0.4;
  const handle = mesh(box(0.025, 0.02, 0.24), wood, root, -0.15, 0.912, 0.18);
  handle.rotation.y = 0.4;
  for (const [x, z, r] of [[0.1, 0.0, 0.05], [0.2, 0.12, 0.035], [0.02, 0.15, 0.03]] as const) {
    const g = mesh(gearGeometry(r, 8, 0.012), iron, root, x, 0.907, z);
    g.rotation.x = -Math.PI / 2;
  }
  // pegboard behind
  mesh(box(1.2, 0.6, 0.02), palette.mat(0x9a7a55), root, 0, 1.3, -0.32);
  const peg = mesh(box(0.03, 0.25, 0.015), iron, root, -0.4, 1.35, -0.3);
  peg.rotation.z = 0.1;
  mesh(box(0.08, 0.03, 0.015), iron, root, -0.4, 1.48, -0.3);
  mesh(box(0.025, 0.3, 0.015), dark, root, -0.2, 1.3, -0.3);
  mesh(box(0.06, 0.08, 0.02), iron, root, -0.2, 1.47, -0.3);
  const saw = mesh(box(0.35, 0.1, 0.006), iron, root, 0.2, 1.3, -0.305);
  saw.rotation.z = -0.05;
  mesh(box(0.08, 0.1, 0.02), wood, root, 0.42, 1.3, -0.3);
  // spare parts are iron, never brass, so they are not mistaken for the gear the machine needs
  mesh(gearGeometry(0.08, 10, 0.015), iron, root, 0.0, 1.45, -0.3);
  mesh(box(0.05, 0.05, 0.05), brass, root, 0.3, 0.93, -0.15);
  return { object: root };
};

registerPrefab('workbench', workbench);

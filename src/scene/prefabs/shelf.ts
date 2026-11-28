import * as THREE from 'three';
import type { Prefab } from '../api';
import { registerPrefab } from './index';
import { box, cyl, gearGeometry, mesh } from './shared';

// Wall shelf, 1.0 m wide, centred on the anchor, with jars, a box and spare gears. Decor.

export const shelf: Prefab = (_node, palette) => {
  const root = new THREE.Group();
  const dark = palette.mat(palette.woodDark);
  const brass = palette.mat(palette.brass, { metallic: true });
  const glass = palette.mat(palette.glass);
  mesh(box(1.0, 0.035, 0.22), dark, root, 0, -0.1, 0.11);
  for (const x of [-0.38, 0.38]) mesh(box(0.03, 0.14, 0.16), dark, root, x, -0.185, 0.08);
  // jars with brass lids
  [-0.4, -0.3, -0.2].forEach((x, i) => {
    const h = 0.14 + (i % 2) * 0.04;
    mesh(cyl(0.04, 0.04, h, 8), glass, root, x, -0.0825 + h / 2, 0.11);
    mesh(cyl(0.042, 0.042, 0.02, 8), brass, root, x, -0.0825 + h + 0.01, 0.11);
  });
  mesh(box(0.22, 0.12, 0.15), palette.mat(palette.wood), root, 0.05, -0.0225, 0.11);
  mesh(box(0.23, 0.02, 0.16), palette.mat(palette.woodLight), root, 0.05, 0.045, 0.11);
  // spare gears in iron: only the bookcase gear is brass
  const iron = palette.mat(palette.iron, { metallic: true });
  const g1 = mesh(gearGeometry(0.09, 12, 0.02), iron, root, 0.32, 0.01, 0.06);
  g1.rotation.y = -0.15;
  const g2 = mesh(gearGeometry(0.06, 9, 0.02), iron, root, 0.42, -0.02, 0.1);
  g2.rotation.y = 0.2;
  return { object: root };
};

registerPrefab('shelf', shelf);

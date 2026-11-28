import * as THREE from 'three';
import type { Prefab } from '../api';
import { registerPrefab } from './index';
import { cyl, floorShadow, mesh, sphere, torus } from './shared';

// Floor lamp, 1.6 m tall, with a glowing fabric shade. Decor.

export const lamp: Prefab = (_node, palette) => {
  const root = new THREE.Group();
  floorShadow(root, 0.5, 0.5, palette);
  const brass = palette.mat(palette.brass, { metallic: true });
  mesh(cyl(0.16, 0.18, 0.03, 12), palette.mat(palette.woodDark), root, 0, 0.015, 0);
  mesh(cyl(0.015, 0.015, 1.4, 6), brass, root, 0, 0.73, 0);
  mesh(sphere(0.03, 8, 6), brass, root, 0, 0.6, 0);
  const glow = palette.mat(palette.lampGlow, { emissive: palette.lampGlow });
  mesh(cyl(0.12, 0.22, 0.26, 10), glow, root, 0, 1.47, 0);
  mesh(torus(0.122, 0.008, 4, 10), brass, root, 0, 1.6, 0).rotation.x = Math.PI / 2;
  mesh(torus(0.222, 0.008, 4, 10), brass, root, 0, 1.34, 0).rotation.x = Math.PI / 2;
  return { object: root };
};

registerPrefab('lamp', lamp);

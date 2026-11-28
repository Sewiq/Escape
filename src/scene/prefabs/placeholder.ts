import * as THREE from 'three';
import type { Prefab } from '../api';
import type { Mechanism } from '../../engine/types';

const KIND_COLOR: Record<Mechanism['kind'], number> = {
  clue: 0x9a9a9a,
  take: 0xd9b43a,
  useItem: 0x3f7a4a,
  code: 0x3a5ca8,
  sequence: 0xb23a3a,
  dial: 0x8a4fa8,
  door: 0x8a5a33,
};

export const placeholder: Prefab = (node, palette) => {
  const group = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(0.5, 0.5, 0.5),
    palette.mat(KIND_COLOR[node.mechanism.kind]),
  );
  body.position.y = 0.25;
  group.add(body);

  const m = node.mechanism;
  if (m.kind !== 'sequence') return { object: group };

  const parts: Record<string, THREE.Object3D> = {};
  const size = 0.12;
  const gap = 0.04;
  const n = m.parts.length;
  m.parts.forEach((id, i) => {
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(size, size, size),
      palette.mat(0xe0e0e0),
    );
    mesh.position.set((i - (n - 1) / 2) * (size + gap), 0.5 + size / 2 + 0.02, 0);
    group.add(mesh);
    parts[id] = mesh;
  });
  return { object: group, parts };
};

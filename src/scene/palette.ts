import * as THREE from 'three';
import type { Palette } from './api';

export function createPalette(): Palette {
  const cache = new Map<string, THREE.Material>();
  return {
    wall: 0xe8d9b8, wallTrim: 0xc9b48a, floor: 0x7a5233, ceiling: 0xf1e6cf,
    wood: 0x8a5a33, woodDark: 0x5a3a22, woodLight: 0xb98652,
    brass: 0xc9993a, iron: 0x4a4a52, paper: 0xf3ead2, fabric: 0x8c3b3b, glass: 0xbcd6dd,
    night: 0x1c2a52,
    lampGlow: 0xffd88a, shadow: 0x2a1c12,
    book: { red: 0xb23a3a, green: 0x3f7a4a, blue: 0x3a5ca8, yellow: 0xd9b43a },
    bookNeutral: 0x8a7a66,
    mat(color, opts) {
      const emissive = opts?.emissive ?? 0;
      const metallic = opts?.metallic ?? false;
      const key = `${color}|${emissive}|${metallic}`;
      let m = cache.get(key);
      if (!m) {
        m = new THREE.MeshStandardMaterial({
          color,
          emissive,
          flatShading: true,
          metalness: metallic ? 0.7 : 0,
          roughness: metallic ? 0.4 : 0.85,
        });
        cache.set(key, m);
      }
      return m;
    },
  };
}

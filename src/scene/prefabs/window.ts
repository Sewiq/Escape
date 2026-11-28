import * as THREE from 'three';
import type { Prefab } from '../api';
import { registerPrefab } from './index';
import { box, hex, mesh, texMat } from './shared';

// Window on the wall, centred on the anchor: 0.9 × 1.1 m of deep-blue night (the one cool accent)
// with a moon and a few stars, a wooden frame, sill and curtains. Decor.

const W = 0.9;
const H = 1.1;

export const windowPrefab: Prefab = (_node, palette) => {
  const root = new THREE.Group();
  const dark = palette.mat(palette.woodDark);
  const night = texMat('night-sky', palette, palette.night, 256, 320, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#101a3a');
    g.addColorStop(1, hex(palette.night));
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
    c.fillStyle = '#f3ead2';
    c.beginPath();
    c.arc(w * 0.7, h * 0.22, w * 0.08, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#101a3a';
    c.beginPath();
    c.arc(w * 0.73, h * 0.2, w * 0.07, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = 'rgba(243,234,210,0.85)';
    for (const [x, y] of [[0.2, 0.15], [0.35, 0.32], [0.15, 0.48], [0.55, 0.42], [0.82, 0.55], [0.42, 0.1]]) {
      c.fillRect(w * x!, h * y!, 3, 3);
    }
    // distant rooftops
    c.fillStyle = '#0a1028';
    c.beginPath();
    c.moveTo(0, h);
    c.lineTo(0, h * 0.8);
    c.lineTo(w * 0.2, h * 0.72);
    c.lineTo(w * 0.35, h * 0.8);
    c.lineTo(w * 0.35, h * 0.76);
    c.lineTo(w * 0.6, h * 0.76);
    c.lineTo(w * 0.75, h * 0.68);
    c.lineTo(w, h * 0.78);
    c.lineTo(w, h);
    c.fill();
  }, { glow: 0.6 });
  mesh(box(W, H, 0.01), night, root, 0, 0, 0.005);
  // frame and muntins
  mesh(box(W + 0.12, 0.07, 0.07), dark, root, 0, H / 2 + 0.035, 0.035);
  mesh(box(W + 0.12, 0.07, 0.07), dark, root, 0, -H / 2 - 0.035, 0.035);
  mesh(box(0.07, H, 0.07), dark, root, -W / 2 - 0.035, 0, 0.035);
  mesh(box(0.07, H, 0.07), dark, root, W / 2 + 0.035, 0, 0.035);
  mesh(box(0.035, H, 0.04), dark, root, 0, 0, 0.02);
  mesh(box(W, 0.035, 0.04), dark, root, 0, 0.1, 0.02);
  // sill
  mesh(box(W + 0.2, 0.04, 0.16), palette.mat(palette.woodLight), root, 0, -H / 2 - 0.09, 0.08);
  // curtains
  const fabric = palette.mat(palette.fabric);
  for (const sx of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      mesh(box(0.08, H + 0.2, 0.04), fabric, root, sx * (W / 2 + 0.06 + i * 0.07), -0.04, 0.1 + (i % 2) * 0.02);
    }
  }
  mesh(box(W + 0.6, 0.03, 0.03), palette.mat(palette.brass, { metallic: true }), root, 0, H / 2 + 0.13, 0.11);
  return { object: root };
};

registerPrefab('window', windowPrefab);

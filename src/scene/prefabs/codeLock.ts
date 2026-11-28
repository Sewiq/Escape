import * as THREE from 'three';
import type { Prefab } from '../api';
import { registerPrefab } from './index';
import { shapeGeometry } from './shapes';
import { Animator, box, cyl, hex, mesh, shake, sphere, texMat } from './shared';

// Three-wheel combination lock on the wall beside the study door. Plate 0.3 × 0.36 m,
// centred on the anchor. Above each wheel: the symbol from params.symbols (same geometry
// as on the picture frames). `solved` retracts the bolt and lights the lamp; `rejected` shakes.

const XS = [-0.085, 0, 0.085];

export const codeLock: Prefab = (node, palette) => {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const symbols = Array.isArray(node.params?.symbols) ? (node.params.symbols as unknown[]).map(String) : [];
  const brass = palette.mat(palette.brass, { metallic: true });
  const dark = palette.mat(palette.woodDark);
  const shadow = palette.mat(palette.shadow);
  const iron = palette.mat(palette.iron, { metallic: true });

  // wooden backing board and brass plate
  mesh(box(0.34, 0.42, 0.02), dark, body, 0, 0, 0.01);
  mesh(box(0.3, 0.38, 0.016), brass, body, 0, 0, 0.026);
  for (const [x, y] of [[-0.13, 0.17], [0.13, 0.17], [-0.13, -0.17], [0.13, -0.17]] as const) {
    mesh(cyl(0.008, 0.008, 0.01, 6), iron, body, x, y, 0.036).rotation.x = Math.PI / 2;
  }

  // symbol medallions
  XS.forEach((x, i) => {
    const s = symbols[i];
    mesh(cyl(0.036, 0.036, 0.01, 18), shadow, body, x, 0.105, 0.036).rotation.x = Math.PI / 2;
    if (s) {
      const g = mesh(shapeGeometry(s), brass, body, x, 0.105, 0.0425);
      g.scale.set(0.058, 0.058, 1);
    }
  });

  // wheels: a dark slot with a knurled drum showing a digit window
  const digit = texMat('lock-digit', palette, palette.paper, 64, 96, (c, w, h) => {
    c.fillStyle = hex(palette.paper);
    c.fillRect(0, 0, w, h);
    c.fillStyle = '#2b1d12';
    c.font = `bold ${Math.round(h * 0.7)}px Georgia, serif`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText('0', w / 2, h / 2 + 4);
  }, { glow: 0.2 });
  mesh(box(0.25, 0.1, 0.01), shadow, body, 0, 0.0, 0.036);
  for (const x of XS) {
    const drum = mesh(cyl(0.045, 0.045, 0.06, 12), iron, body, x, 0, 0.012);
    drum.rotation.z = Math.PI / 2;
    mesh(box(0.05, 0.072, 0.004), digit, body, x, 0, 0.058);
  }

  // indicator lamp and bolt
  const lampOff = palette.mat(0x4a2a1a);
  const lampOn = palette.mat(palette.lampGlow, { emissive: palette.lampGlow });
  const lamp = mesh(sphere(0.02, 10, 8), lampOff, body, 0, -0.095, 0.04);
  mesh(cyl(0.028, 0.028, 0.01, 12), dark, body, 0, -0.095, 0.034).rotation.x = Math.PI / 2;
  mesh(box(0.2, 0.03, 0.012), shadow, body, 0.05, -0.15, 0.036);
  const bolt = mesh(box(0.15, 0.022, 0.02), iron, body, 0.11, -0.15, 0.042);
  const knob = mesh(sphere(0.014, 8, 6), brass, bolt, -0.05, 0, 0.016);
  void knob;

  const anim = new Animator();
  const setOpen = (open: boolean): void => {
    bolt.position.x = open ? 0.0 : 0.11;
    lamp.material = open ? lampOn : lampOff;
  };

  return {
    object: root,
    setState(solved) {
      anim.clear();
      body.position.x = 0;
      setOpen(solved);
    },
    onEvent(e, done) {
      if (e.type === 'solved') {
        lamp.material = lampOn;
        anim.to(() => bolt.position.x, (v) => (bolt.position.x = v), 0, 450, done);
      } else if (e.type === 'rejected') {
        shake(anim, body, done, 0.008);
      } else {
        done();
      }
    },
    update: (dt) => anim.update(dt),
  };
};

registerPrefab('codeLock', codeLock);

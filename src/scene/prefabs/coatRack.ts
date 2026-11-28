import * as THREE from 'three';
import type { Prefab } from '../api';
import { registerPrefab } from './index';
import { Animator, box, cyl, geo, mesh, shake, sphere } from './shared';

// Wall coat rack, 0.6 m wide, hung with its centre on the wall at the anchor.
// A long coat hangs from it; the bow of a small brass key peeks out of the coat pocket.
// `taken` lifts the key out of the pocket and it disappears.

function coatGeometry(): THREE.BufferGeometry {
  return geo('coat-body', () => {
    // Trapezoid profile (narrow shoulders, wider hem) extruded to a shallow depth.
    const s = new THREE.Shape();
    s.moveTo(-0.13, 0);
    s.lineTo(0.13, 0);
    s.lineTo(0.2, -0.86);
    s.lineTo(-0.2, -0.86);
    s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.12, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 1 });
    g.translate(0, 0, -0.06);
    return g;
  });
}

export const coatRack: Prefab = (_node, palette) => {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const dark = palette.mat(palette.woodDark);
  const brass = palette.mat(palette.brass, { metallic: true });
  const coat = palette.mat(palette.fabric);
  const coatDark = palette.mat(0x6e2c2c);

  // board with three hooks
  mesh(box(0.6, 0.11, 0.03), dark, body, 0, 0.36, 0.015);
  mesh(box(0.62, 0.02, 0.05), dark, body, 0, 0.425, 0.025);
  for (const x of [-0.2, 0, 0.2]) {
    const h = mesh(cyl(0.011, 0.011, 0.09, 6), brass, body, x, 0.34, 0.07);
    h.rotation.x = Math.PI / 2 - 0.5;
    mesh(sphere(0.018, 8, 6), brass, body, x, 0.36, 0.11);
  }

  // coat on the middle hook
  const c = new THREE.Group();
  c.position.set(0, 0.33, 0.1);
  body.add(c);
  mesh(coatGeometry(), coat, c, 0, -0.03, 0);
  // collar
  const collar = mesh(cyl(0.07, 0.13, 0.06, 6), coatDark, c, 0, -0.02, 0);
  collar.scale.z = 0.6;
  // sleeves
  for (const sx of [-1, 1]) {
    const sl = mesh(box(0.07, 0.58, 0.1), coat, c, sx * 0.165, -0.33, 0.0);
    sl.rotation.z = sx * 0.1;
    mesh(box(0.075, 0.07, 0.105), coatDark, c, sx * 0.19, -0.6, 0.0);
  }
  // front seam and buttons
  mesh(box(0.012, 0.8, 0.01), coatDark, c, 0.01, -0.45, 0.085);
  for (let i = 0; i < 4; i++) mesh(sphere(0.013, 6, 4), brass, c, 0.04, -0.15 - i * 0.15, 0.085);
  // pocket (right of the seam as seen) with flap
  mesh(box(0.13, 0.12, 0.015), coatDark, c, 0.085, -0.6, 0.087);
  mesh(box(0.14, 0.035, 0.02), coatDark, c, 0.085, -0.535, 0.094);

  // the key: bow and shank sticking out of the pocket
  const key = new THREE.Group();
  key.position.set(0.11, -0.5, 0.092);
  c.add(key);
  const bow = mesh(cyl(0.024, 0.024, 0.008, 12), brass, key, 0, 0.03, 0);
  bow.rotation.x = Math.PI / 2;
  mesh(box(0.012, 0.05, 0.008), brass, key, 0, -0.005, 0);

  // a hat on the left hook
  const hat = new THREE.Group();
  hat.position.set(-0.2, 0.3, 0.11);
  body.add(hat);
  mesh(cyl(0.12, 0.12, 0.015, 14), palette.mat(palette.woodDark), hat, 0, 0, 0);
  mesh(cyl(0.065, 0.075, 0.09, 12), palette.mat(palette.woodDark), hat, 0, 0.05, 0);
  mesh(cyl(0.077, 0.077, 0.02, 12), palette.mat(palette.fabric), hat, 0, 0.02, 0);
  hat.rotation.set(0.9, 0, 0.25);

  // a scarf on the right hook
  const scarfMat = palette.mat(palette.wallTrim);
  mesh(box(0.06, 0.38, 0.02), scarfMat, body, 0.2, 0.15, 0.1);
  mesh(box(0.06, 0.3, 0.02), scarfMat, body, 0.235, 0.18, 0.115);

  const anim = new Animator();
  const setTaken = (taken: boolean): void => {
    key.visible = !taken;
    key.position.y = -0.5;
    key.scale.setScalar(1);
  };

  return {
    object: root,
    setState(solved) {
      anim.clear();
      setTaken(solved);
    },
    onEvent(e, done) {
      if (e.type === 'taken' || e.type === 'solved') {
        if (!key.visible) return done();
        anim.add(
          450,
          (k) => {
            key.position.y = -0.5 + 0.12 * k;
            key.scale.setScalar(1 - k * 0.9);
          },
          () => {
            setTaken(true);
            done();
          },
        );
      } else if (e.type === 'rejected') {
        shake(anim, body, done, 0.008);
      } else {
        done();
      }
    },
    update: (dt) => anim.update(dt),
  };
};

registerPrefab('coatRack', coatRack);

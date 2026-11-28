import * as THREE from 'three';
import type { Prefab } from '../api';
import { registerPrefab } from './index';
import { Animator, box, cyl, floorShadow, mesh, shake, sphere } from './shared';

// Chest of drawers, 1.0 m wide, 0.86 m tall, 0.46 m deep. The top drawer has a keyhole;
// `solved` slides it out, `rejected` rattles it.

const OPEN = 0.26;

export const dresser: Prefab = (_node, palette) => {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  floorShadow(root, 1.2, 0.7, palette);

  const wood = palette.mat(palette.wood);
  const dark = palette.mat(palette.woodDark);
  const light = palette.mat(palette.woodLight);
  const brass = palette.mat(palette.brass, { metallic: true });
  const shadow = palette.mat(palette.shadow);

  // legs, carcass, top
  for (const x of [-0.44, 0.44]) for (const z of [-0.18, 0.18]) mesh(cyl(0.025, 0.018, 0.1, 6), dark, body, x, 0.05, z);
  mesh(box(0.96, 0.7, 0.42), wood, body, 0, 0.45, -0.01);
  mesh(box(1.0, 0.04, 0.46), dark, body, 0, 0.82, 0);
  mesh(box(0.98, 0.04, 0.44), dark, body, 0, 0.11, 0);

  const handle = (parent: THREE.Object3D, x: number, y: number, z: number): void => {
    const b = mesh(cyl(0.008, 0.008, 0.12, 6), brass, parent, x, y, z + 0.025);
    b.rotation.z = Math.PI / 2;
    mesh(box(0.012, 0.02, 0.025), brass, parent, x - 0.055, y, z + 0.012);
    mesh(box(0.012, 0.02, 0.025), brass, parent, x + 0.055, y, z + 0.012);
  };

  // lower two drawers (fixed)
  for (const y of [0.24, 0.45]) {
    mesh(box(0.88, 0.18, 0.02), light, body, 0, y, 0.205);
    handle(body, -0.22, y, 0.215);
    handle(body, 0.22, y, 0.215);
  }

  // top drawer: moving group with an open box behind its front
  const drawer = new THREE.Group();
  body.add(drawer);
  mesh(box(0.88, 0.16, 0.02), light, drawer, 0, 0.67, 0.205);
  mesh(box(0.84, 0.012, 0.36), dark, drawer, 0, 0.6, 0.02);
  mesh(box(0.012, 0.12, 0.36), dark, drawer, -0.414, 0.66, 0.02);
  mesh(box(0.012, 0.12, 0.36), dark, drawer, 0.414, 0.66, 0.02);
  mesh(box(0.84, 0.12, 0.012), dark, drawer, 0, 0.66, -0.16);
  mesh(box(0.8, 0.01, 0.32), shadow, drawer, 0, 0.607, 0.02);
  handle(drawer, -0.22, 0.67, 0.215);
  handle(drawer, 0.22, 0.67, 0.215);
  // keyhole escutcheon in the middle of the drawer
  mesh(box(0.05, 0.07, 0.008), brass, drawer, 0, 0.67, 0.218);
  mesh(cyl(0.008, 0.008, 0.01, 8), shadow, drawer, 0, 0.678, 0.223).rotation.x = Math.PI / 2;
  mesh(box(0.006, 0.02, 0.01), shadow, drawer, 0, 0.665, 0.223);

  // on top: candlestick and a small framed photo
  mesh(cyl(0.05, 0.06, 0.015, 10), brass, body, -0.3, 0.848, 0.02);
  mesh(cyl(0.012, 0.012, 0.12, 6), brass, body, -0.3, 0.9, 0.02);
  mesh(cyl(0.018, 0.018, 0.12, 8), palette.mat(palette.paper), body, -0.3, 1.02, 0.02);
  mesh(sphere(0.012, 6, 4), palette.mat(palette.lampGlow, { emissive: palette.lampGlow }), body, -0.3, 1.09, 0.02);
  const photo = new THREE.Group();
  photo.position.set(0.28, 0.84, -0.06);
  photo.rotation.x = -0.18;
  body.add(photo);
  mesh(box(0.18, 0.22, 0.015), dark, photo, 0, 0.11, 0);
  mesh(box(0.13, 0.17, 0.01), palette.mat(palette.wallTrim), photo, 0, 0.11, 0.006);

  const anim = new Animator();
  return {
    object: root,
    setState(solved) {
      anim.clear();
      drawer.position.z = solved ? OPEN : 0;
      body.position.x = 0;
    },
    onEvent(e, done) {
      if (e.type === 'solved') {
        anim.to(() => drawer.position.z, (v) => (drawer.position.z = v), OPEN, 600, done);
      } else if (e.type === 'rejected') {
        shake(anim, drawer, done, 0.01);
      } else {
        done();
      }
    },
    update: (dt) => anim.update(dt),
  };
};

registerPrefab('dresser', dresser);

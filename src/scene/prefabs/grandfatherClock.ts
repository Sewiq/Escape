import * as THREE from 'three';
import type { Prefab } from '../api';
import { registerPrefab } from './index';
import { clockFace } from './clockFace';
import { Animator, box, cyl, floorShadow, geo, mesh, shake, sphere } from './shared';

// Standing clock, 0.56 m wide, 2.05 m tall, 0.36 m deep. Face centre at y = 1.6 (the close-up height).
// Shows params.minutes, fixed.

export const grandfatherClock: Prefab = (node, palette) => {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  floorShadow(root, 0.75, 0.5, palette);

  const wood = palette.mat(palette.wood);
  const dark = palette.mat(palette.woodDark);
  const light = palette.mat(palette.woodLight);
  const brass = palette.mat(palette.brass, { metallic: true });

  // plinth and base
  mesh(box(0.56, 0.08, 0.36), dark, body, 0, 0.04, 0);
  mesh(box(0.5, 0.42, 0.32), wood, body, 0, 0.29, 0);
  mesh(box(0.38, 0.28, 0.02), light, body, 0, 0.29, 0.165);
  mesh(box(0.54, 0.04, 0.34), dark, body, 0, 0.52, 0);
  // waist with glass door and pendulum
  mesh(box(0.4, 0.76, 0.26), wood, body, 0, 0.92, 0);
  mesh(box(0.3, 0.6, 0.01), palette.mat(palette.shadow), body, 0, 0.94, 0.131);
  const rodGeo = box(0.012, 0.42, 0.01);
  mesh(rodGeo, brass, body, 0, 1.05, 0.14);
  const bob = mesh(cyl(0.065, 0.065, 0.015, 14), brass, body, 0, 0.8, 0.142);
  bob.rotation.x = Math.PI / 2;
  // door frame strips
  mesh(box(0.34, 0.03, 0.02), light, body, 0, 1.26, 0.135);
  mesh(box(0.34, 0.03, 0.02), light, body, 0, 0.62, 0.135);
  mesh(box(0.03, 0.62, 0.02), light, body, -0.16, 0.94, 0.135);
  mesh(box(0.03, 0.62, 0.02), light, body, 0.16, 0.94, 0.135);
  mesh(box(0.48, 0.04, 0.3), dark, body, 0, 1.32, 0);
  // hood
  mesh(box(0.52, 0.5, 0.32), wood, body, 0, 1.59, 0);
  mesh(box(0.56, 0.05, 0.36), dark, body, 0, 1.865, 0);
  // bonnet: low triangular pediment
  mesh(pedimentGeometry(), wood, body, 0, 1.89, 0);
  const finial = mesh(sphere(0.035, 8, 6), brass, body, 0, 2.05, 0);
  finial.scale.y = 1.3;
  // brass bezel and face
  const bezel = mesh(cyl(0.215, 0.215, 0.03, 28), brass, body, 0, 1.6, 0.165);
  bezel.rotation.x = Math.PI / 2;
  const face = clockFace(palette, 0.19);
  face.group.position.set(0, 1.6, 0.182);
  body.add(face.group);
  // hood columns
  for (const x of [-0.235, 0.235]) {
    mesh(cyl(0.02, 0.02, 0.46, 6), light, body, x, 1.59, 0.15);
  }

  const minutes = typeof node.params?.minutes === 'number' ? node.params.minutes : 0;
  face.setMinutes(minutes);

  const anim = new Animator();
  return {
    object: root,
    setDial: (m) => {
      if (m !== null) face.setMinutes(m); // null (end of a preview) does not apply: it never moves
    },
    setState: () => {},
    onEvent(e, done) {
      if (e.type === 'rejected') shake(anim, body, done, 0.006);
      else done();
    },
    update: (dt) => anim.update(dt),
  };
};

function pedimentGeometry(): THREE.BufferGeometry {
  return geo('gclock-pediment', () => {
    const s = new THREE.Shape([new THREE.Vector2(-0.29, 0), new THREE.Vector2(0.29, 0), new THREE.Vector2(0, 0.13)]);
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.32, bevelEnabled: false });
    g.translate(0, 0, -0.16);
    return g;
  });
}

registerPrefab('grandfatherClock', grandfatherClock);

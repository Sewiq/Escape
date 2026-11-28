import * as THREE from 'three';
import type { Prefab } from '../api';
import { registerPrefab } from './index';
import { clockFace } from './clockFace';
import { Animator, box, childIdFor, cyl, mesh, shake, sphere, torus } from './shared';

// Wall clock with a small cabinet below, centred on the anchor (about 0.46 × 0.78 m).
// Until its own node is solved the minute hand is missing (only the short hour hand is there);
// `solved` puts the minute hand on. setDial(minutes) moves the hands. The child dial node's
// `solved` (forwarded by the scene) opens the cabinet flap and the key inside disappears.
// setDial(null) ends a dial-pad preview: the hands go back to the resting time (7:00 until the
// dial is solved, the solved time afterwards).

const FACE_Y = 0.13;
const INITIAL = 7 * 60; // the stopped clock: hour hand on 7
const FLAP_OPEN = 1.25;

export const wallClock: Prefab = (node, palette) => {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const wood = palette.mat(palette.wood);
  const dark = palette.mat(palette.woodDark);
  const light = palette.mat(palette.woodLight);
  const brass = palette.mat(palette.brass, { metallic: true });
  const shadow = palette.mat(palette.shadow);
  const iron = palette.mat(palette.iron, { metallic: true });

  // round case
  const disc = mesh(cyl(0.23, 0.23, 0.07, 28), wood, body, 0, FACE_Y, 0.035);
  disc.rotation.x = Math.PI / 2;
  mesh(torus(0.2, 0.018, 6, 32), brass, body, 0, FACE_Y, 0.075);
  const face = clockFace(palette, 0.185);
  face.group.position.set(0, FACE_Y, 0.073);
  body.add(face.group);
  // crown on top
  mesh(cyl(0.025, 0.025, 0.05, 8), brass, body, 0, FACE_Y + 0.25, 0.035);
  mesh(sphere(0.03, 8, 6), brass, body, 0, FACE_Y + 0.285, 0.035);

  // cabinet below with a flap hinged at its bottom edge
  const CY = -0.24;
  mesh(box(0.3, 0.28, 0.12), wood, body, 0, CY, 0.06);
  mesh(box(0.34, 0.03, 0.14), dark, body, 0, CY - 0.155, 0.07);
  mesh(box(0.22, 0.2, 0.01), shadow, body, 0, CY, 0.121);
  const key = new THREE.Group();
  key.position.set(0, CY + 0.01, 0.13);
  key.scale.z = 0.6;
  body.add(key);
  mesh(torus(0.025, 0.008, 4, 12), iron, key, 0, 0.05, 0);
  mesh(box(0.012, 0.08, 0.01), iron, key, 0, -0.005, 0);
  mesh(box(0.03, 0.012, 0.01), iron, key, 0.012, -0.04, 0);
  const flap = new THREE.Group();
  flap.position.set(0, CY - 0.11, 0.15);
  body.add(flap);
  mesh(box(0.24, 0.22, 0.014), light, flap, 0, 0.11, 0);
  mesh(box(0.2, 0.18, 0.01), wood, flap, 0, 0.11, 0.008);
  mesh(sphere(0.014, 8, 6), brass, flap, 0, 0.19, 0.02);

  const dialId = childIdFor(node, 'dial');
  let minutes = INITIAL;
  let resting = INITIAL; // what the hands show when nobody is previewing
  face.setMinutes(minutes);
  face.minute.visible = false;

  const anim = new Animator();
  const setFlap = (open: boolean): void => {
    flap.rotation.x = open ? FLAP_OPEN : 0;
    key.visible = !open;
    key.scale.set(1, 1, 0.6);
  };

  return {
    object: root,
    setState(solved) {
      anim.clear();
      body.position.x = 0;
      face.minute.visible = solved;
      face.minute.scale.setScalar(1);
      if (!solved) setFlap(false);
    },
    setDial(m) {
      minutes = m ?? resting;
      face.setMinutes(minutes);
    },
    onEvent(e, done) {
      const own = 'node' in e && e.node === node.id;
      if (e.type === 'solved' && own) {
        // the missing minute hand is put on
        face.minute.visible = true;
        face.setMinutes(minutes);
        anim.add(450, (k) => face.minute.scale.setScalar(0.2 + 0.8 * k), done);
      } else if (e.type === 'solved' && dialId !== null && e.node === dialId) {
        // child dial solved: the cabinet opens and the key is taken
        resting = minutes;
        face.minute.visible = true;
        anim.to(() => flap.rotation.x, (v) => (flap.rotation.x = v), FLAP_OPEN, 420, () => {
          anim.add(
            220,
            (k) => key.scale.setScalar(1 - 0.9 * k),
            () => {
              key.visible = false;
              done();
            },
          );
        });
      } else if (e.type === 'rejected') {
        shake(anim, body, done, 0.006);
      } else {
        done();
      }
    },
    update: (dt) => anim.update(dt),
  };
};

registerPrefab('wallClock', wallClock);

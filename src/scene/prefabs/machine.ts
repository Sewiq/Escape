import * as THREE from 'three';
import type { Prefab } from '../api';
import { registerPrefab } from './index';
import { Animator, after, box, cyl, floorShadow, gearGeometry, hex, mesh, sequenceFor, shake, sphere, texMat } from './shared';

// The watchmaker's machine, 1.4 m wide, 1.38 m tall, 0.56 m deep. A train of brass gears with one
// empty axle (own node `solved` = the gear is fitted). Three big levers lettered A, B, C are the
// parts `a`, `b`, `c` of the child sequence node: sequenceProgress tilts the pulled lever,
// sequenceReset raises all, the child's `solved` tilts the last one, spins the gears and drops
// a brass key into the tray.

const W = 1.4;
const D = 0.56;
const PULL = 0.75;

export const machine: Prefab = (node, palette) => {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  floorShadow(root, 1.7, 0.85, palette);

  const wood = palette.mat(palette.wood);
  const dark = palette.mat(palette.woodDark);
  const brass = palette.mat(palette.brass, { metallic: true });
  const iron = palette.mat(palette.iron, { metallic: true });
  const shadow = palette.mat(palette.shadow);
  const copper = palette.mat(0xb06a3a, { metallic: true });

  // cabinet
  for (const x of [-W / 2 + 0.06, W / 2 - 0.06]) for (const z of [-D / 2 + 0.06, D / 2 - 0.06]) {
    mesh(box(0.08, 0.08, 0.08), dark, body, x, 0.04, z);
  }
  mesh(box(W, 0.66, D), wood, body, 0, 0.41, 0);
  mesh(box(W + 0.04, 0.05, D + 0.04), dark, body, 0, 0.765, 0);
  mesh(box(W - 0.1, 0.5, 0.02), dark, body, 0, 0.43, D / 2);
  mesh(box(W - 0.16, 0.44, 0.02), palette.mat(palette.woodLight), body, 0, 0.43, D / 2 + 0.01);

  // upper works: iron back plate with brass rim
  const top = new THREE.Group();
  top.position.set(0, 0.79, -0.08);
  body.add(top);
  mesh(box(1.24, 0.58, 0.05), iron, top, 0, 0.29, 0);
  mesh(box(1.28, 0.03, 0.07), brass, top, 0, 0.59, 0);
  for (const x of [-0.63, 0.63]) mesh(box(0.03, 0.6, 0.07), brass, top, x, 0.29, 0);
  // chimney and pressure gauge for character
  mesh(cyl(0.05, 0.06, 0.22, 8), copper, top, 0.48, 0.7, -0.02);
  mesh(cyl(0.07, 0.07, 0.03, 8), copper, top, 0.48, 0.815, -0.02);
  const gauge = mesh(cyl(0.07, 0.07, 0.03, 16), brass, top, -0.5, 0.47, 0.04);
  gauge.rotation.x = Math.PI / 2;
  mesh(cyl(0.058, 0.058, 0.01, 16), palette.mat(palette.paper), top, -0.5, 0.47, 0.058).rotation.x = Math.PI / 2;
  const needle = mesh(box(0.008, 0.05, 0.006), palette.mat(palette.fabric), top, -0.5, 0.485, 0.066);
  needle.rotation.z = -0.6;

  // gear train: left, (missing) middle, right, plus a small one
  const gears: { g: THREE.Object3D; dir: number }[] = [];
  const addGear = (x: number, y: number, r: number, teeth: number, dir: number): THREE.Mesh => {
    const g = mesh(gearGeometry(r, teeth, 0.04), brass, top, x, y, 0.05);
    gears.push({ g, dir: dir / r });
    return g;
  };
  addGear(-0.27, 0.3, 0.17, 14, 1);
  addGear(0.3, 0.3, 0.15, 12, 1);
  addGear(0.15, 0.1, 0.07, 8, -1);
  // axles
  for (const [x, y] of [[-0.27, 0.3], [0.3, 0.3], [0.15, 0.1]] as const) {
    mesh(cyl(0.025, 0.025, 0.08, 8), iron, top, x, y, 0.06).rotation.x = Math.PI / 2;
  }
  // the empty axle where the gear belongs: a short peg with a brass ring marking the spot
  const peg = mesh(cyl(0.022, 0.022, 0.12, 8), copper, top, 0.0, 0.33, 0.07);
  peg.rotation.x = Math.PI / 2;
  const socket = mesh(cyl(0.05, 0.05, 0.01, 16), shadow, top, 0.0, 0.33, 0.03);
  socket.rotation.x = Math.PI / 2;
  const fitted = mesh(gearGeometry(0.12, 10, 0.045), palette.mat(palette.brass, { metallic: true, emissive: 0x221500 }), top, 0.0, 0.33, 0.07);
  gears.push({ g: fitted, dir: -1 / 0.12 });

  // levers on the cabinet front
  const parts: Record<string, THREE.Object3D> = {};
  const seq = sequenceFor(node);
  const leverIds = seq?.parts ?? ['a', 'b', 'c'];
  const lever = (id: string, i: number): THREE.Group => {
    const x = (i - (leverIds.length - 1) / 2) * 0.36;
    // slot, hub
    mesh(box(0.06, 0.26, 0.01), shadow, body, x, 0.58, D / 2 + 0.022);
    const pivot = new THREE.Group();
    pivot.position.set(x, 0.5, D / 2 + 0.05);
    body.add(pivot);
    const hub = mesh(cyl(0.055, 0.055, 0.06, 12), iron, pivot, 0, 0, 0);
    hub.rotation.z = Math.PI / 2;
    mesh(box(0.04, 0.34, 0.04), iron, pivot, 0, 0.17, 0);
    mesh(sphere(0.055, 10, 8), palette.mat(palette.fabric), pivot, 0, 0.36, 0);
    // letter plate under the lever
    const letter = id.toUpperCase();
    const mat = texMat(`letter:${letter}`, palette, palette.paper, 128, 128, (c, w, h) => {
      c.fillStyle = hex(palette.paper);
      c.fillRect(0, 0, w, h);
      c.fillStyle = hex(palette.night);
      c.font = `bold ${Math.round(h * 0.78)}px Georgia, 'Times New Roman', serif`;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(letter, w / 2, h / 2 + 5);
    }, { glow: 0.3 });
    mesh(box(0.15, 0.15, 0.012), brass, body, x, 0.3, D / 2 + 0.024);
    mesh(box(0.125, 0.125, 0.006), mat, body, x, 0.3, D / 2 + 0.032);
    return pivot;
  };
  leverIds.forEach((id, i) => (parts[id] = lever(id, i)));

  // key tray on the right side of the cabinet top
  mesh(box(0.22, 0.03, 0.16), brass, body, 0.5, 0.8, 0.15);
  const key = new THREE.Group();
  key.position.set(0.5, 0.83, 0.15);
  key.rotation.x = -Math.PI / 2;
  body.add(key);
  mesh(cyl(0.025, 0.025, 0.012, 12), brass, key, -0.05, 0, 0).rotation.x = Math.PI / 2;
  mesh(box(0.1, 0.014, 0.012), brass, key, 0.02, 0, 0);
  mesh(box(0.014, 0.03, 0.012), brass, key, 0.06, -0.015, 0);

  const anim = new Animator();
  // the instance is made for the machine-gear node; its child lever sequence gives the order
  const order: string[] = seq?.order ?? [];
  const setLever = (id: string, pulled: boolean): void => {
    const p = parts[id];
    if (p) p.rotation.x = pulled ? PULL : 0;
  };
  const tilt = (id: string | undefined, pulled: boolean, done: () => void): void => {
    const p = id ? parts[id] : undefined;
    if (!p) return done();
    anim.to(() => p.rotation.x, (v) => (p.rotation.x = v), pulled ? PULL : 0, 260, done);
  };
  const setFitted = (on: boolean): void => {
    fitted.visible = on;
    fitted.scale.setScalar(1);
    fitted.position.z = 0.07;
  };
  setFitted(false);
  key.visible = false;

  return {
    object: root,
    parts,
    setState(solved) {
      anim.clear();
      body.position.x = 0;
      setFitted(solved);
      if (!solved) {
        for (const id of Object.keys(parts)) setLever(id, false);
        key.visible = false;
      }
    },
    onEvent(e, done) {
      const own = 'node' in e && e.node === node.id;
      if (e.type === 'solved' && own) {
        // the gear is fitted onto the empty axle
        fitted.visible = true;
        anim.add(
          500,
          (k) => {
            fitted.position.z = 0.25 - 0.18 * k;
            fitted.rotation.z = (1 - k) * 1.5;
          },
          done,
        );
      } else if (e.type === 'sequenceProgress') {
        tilt(order[e.count - 1], true, done);
      } else if (e.type === 'sequenceReset') {
        const fin = after(leverIds.length, done);
        for (const id of leverIds) tilt(id, false, fin);
      } else if (e.type === 'solved') {
        // child levers solved: last lever, gears spin, key drops into the tray
        tilt(order[order.length - 1], true, () => {});
        setFitted(true);
        const start = gears.map(({ g }) => g.rotation.z);
        anim.add(
          700,
          (k) => {
            gears.forEach(({ g, dir }, i) => (g.rotation.z = start[i]! + dir * 0.35 * k * Math.PI));
          },
          done,
        );
        key.visible = true;
        anim.add(500, (k) => (key.position.y = 0.83 + (1 - k) * 0.25));
      } else if (e.type === 'rejected') {
        shake(anim, body, done, 0.008);
      } else {
        done();
      }
    },
    update: (dt) => anim.update(dt),
  };
};

registerPrefab('machine', machine);

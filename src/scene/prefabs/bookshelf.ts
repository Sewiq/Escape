import * as THREE from 'three';
import type { ColorId, Prefab } from '../api';
import { registerPrefab } from './index';
import { shapeGeometry } from './shapes';
import { Animator, after, box, cyl, floorShadow, gearGeometry, mesh, shake } from './shared';

// Bookcase, 1.2 m wide, 1.95 m tall, 0.36 m deep. At eye level four thick coloured books stand
// among neutral ones; each carries its mark (params.marks) on the spine and is a separate part keyed
// by colour id. A pressed book slides in (sequenceProgress), all slide back on sequenceReset;
// `solved` pushes the last one in and slides open the compartment in the plinth.

const W = 1.2;
const D = 0.36;
const PUSH = 0.055;
const BOOK_Y = 0.92; // top of the eye-level shelf board
const GEAR_CLEAR = 0.26; // panel offset at which its left edge (0.26 - 0.18) clears the gear (r 0.075)

type Slot = { kind: 'n'; w: number; h: number; c: number } | { kind: 'c'; id: ColorId };

export const bookshelf: Prefab = (node, palette) => {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  floorShadow(root, 1.45, 0.6, palette);

  const m = node.mechanism;
  const partIds: ColorId[] = (m.kind === 'sequence' ? m.parts : ['red', 'green', 'blue', 'yellow']) as ColorId[];
  const order: string[] = m.kind === 'sequence' ? m.order : [];
  const marks = (node.params?.marks ?? {}) as Record<string, string>;

  const wood = palette.mat(palette.wood);
  const dark = palette.mat(palette.woodDark);
  const shadow = palette.mat(palette.shadow);
  const brass = palette.mat(palette.brass, { metallic: true });
  const cream = palette.mat(palette.paper);

  // carcass
  mesh(box(0.04, 1.95, D), wood, body, -W / 2 + 0.02, 0.975, 0);
  mesh(box(0.04, 1.95, D), wood, body, W / 2 - 0.02, 0.975, 0);
  mesh(box(W + 0.06, 0.06, D + 0.04), dark, body, 0, 1.95, 0.0);
  mesh(box(W - 0.08, 1.9, 0.01), palette.mat(0x4a301c), body, 0, 0.975, -D / 2 + 0.02);
  for (const y of [0.47, BOOK_Y - 0.015, 1.33, 1.71]) mesh(box(W - 0.08, 0.03, D - 0.02), wood, body, 0, y, 0);
  mesh(box(W, 0.06, D), dark, body, 0, 0.03, 0);

  const neutralMats = [palette.bookNeutral, 0x6e5f4e, 0xa08d72, 0x5d4a3a].map((c) => palette.mat(c));
  const book = (parent: THREE.Object3D, x: number, y: number, w: number, h: number, mat: THREE.Material): THREE.Mesh =>
    mesh(box(w, h, 0.24), mat, parent, x, y + h / 2, 0.02);

  // a run of neutral books from x0 to x1 on a shelf
  const fill = (x0: number, x1: number, y: number, seed: number): void => {
    let x = x0;
    let i = seed;
    while (x < x1 - 0.03) {
      const w = 0.035 + ((i * 7) % 4) * 0.008;
      const h = 0.24 + ((i * 5) % 5) * 0.018;
      if (x + w > x1) break;
      book(body, x + w / 2, y, w - 0.004, h, neutralMats[i % neutralMats.length]!);
      x += w;
      i++;
    }
  };

  // eye-level shelf: neutral and coloured books interleaved; coloured order differs from the solution
  const slots: Slot[] = [
    { kind: 'n', w: 0.04, h: 0.26, c: 0 }, { kind: 'n', w: 0.05, h: 0.28, c: 2 },
    { kind: 'c', id: partIds[1] ?? 'green' },
    { kind: 'n', w: 0.04, h: 0.25, c: 1 }, { kind: 'n', w: 0.045, h: 0.27, c: 3 },
    { kind: 'c', id: partIds[3] ?? 'yellow' },
    { kind: 'n', w: 0.05, h: 0.27, c: 0 },
    { kind: 'c', id: partIds[0] ?? 'red' },
    { kind: 'n', w: 0.04, h: 0.24, c: 2 }, { kind: 'n', w: 0.045, h: 0.28, c: 1 },
    { kind: 'c', id: partIds[2] ?? 'blue' },
    { kind: 'n', w: 0.04, h: 0.26, c: 3 }, { kind: 'n', w: 0.05, h: 0.25, c: 0 },
  ];
  const CW = 0.095;
  const CH = 0.33;
  const total = slots.reduce((s, sl) => s + (sl.kind === 'c' ? CW + 0.006 : sl.w), 0);
  let x = -total / 2;
  const parts: Record<string, THREE.Object3D> = {};
  for (const sl of slots) {
    if (sl.kind === 'n') {
      book(body, x + sl.w / 2, BOOK_Y, sl.w - 0.004, sl.h, neutralMats[sl.c]!);
      x += sl.w;
      continue;
    }
    const g = new THREE.Group();
    g.position.set(x + (CW + 0.006) / 2, BOOK_Y, 0.02);
    body.add(g);
    const color = palette.book[sl.id] ?? palette.bookNeutral;
    mesh(box(CW, CH, 0.25), palette.mat(color), g, 0, CH / 2, 0);
    // gold bands and the mark on the spine
    mesh(box(CW + 0.002, 0.012, 0.252), brass, g, 0, CH - 0.03, 0);
    mesh(box(CW + 0.002, 0.012, 0.252), brass, g, 0, 0.035, 0);
    const mk = marks[sl.id];
    if (mk) {
      const s = mesh(shapeGeometry(mk), cream, g, 0, CH * 0.6, 0.1265);
      s.scale.set(0.07, 0.07, 1);
    }
    parts[sl.id] = g;
    x += CW + 0.006;
  }
  // make sure every mechanism part exists even with unexpected ids
  for (const id of partIds) {
    if (!parts[id]) {
      const g = new THREE.Group();
      g.position.set(0, BOOK_Y, 0.02);
      mesh(box(CW, CH, 0.25), palette.mat(palette.bookNeutral), g, 0, CH / 2, 0);
      body.add(g);
      parts[id] = g;
    }
  }

  // other shelves: neutral books, a lying stack, a small brass ornament
  fill(-0.54, 0.25, 0.485, 1);
  fill(-0.54, -0.05, 1.345, 3);
  fill(0.25, 0.54, 1.345, 6);
  fill(-0.2, 0.54, 1.725, 4);
  for (let i = 0; i < 4; i++) mesh(box(0.22 - i * 0.015, 0.035, 0.18), neutralMats[i % 4]!, body, -0.38, 1.745 + i * 0.035, 0.02);
  // brass hourglass ornament (deliberately not a gear: the gear is the hidden prize)
  mesh(box(0.12, 0.015, 0.1), dark, body, 0.1, 1.355, -0.03);
  mesh(box(0.12, 0.015, 0.1), dark, body, 0.1, 1.545, -0.03);
  mesh(cyl(0.012, 0.045, 0.085, 8), palette.mat(palette.glass), body, 0.1, 1.405, -0.03);
  mesh(cyl(0.045, 0.012, 0.085, 8), palette.mat(palette.glass), body, 0.1, 1.49, -0.03);
  for (const sx of [-0.05, 0.05]) mesh(cyl(0.006, 0.006, 0.18, 5), brass, body, 0.1 + sx, 1.45, -0.03);
  mesh(box(0.14, 0.18, 0.14), palette.mat(palette.woodLight), body, 0.4, 0.575, 0.0);

  // plinth compartment: a sliding panel hides a niche with a gear. The gear pokes out past the
  // closed panel, so it is only shown while the solved animation reveals it and hands it over.
  const niche = new THREE.Group();
  niche.position.set(0, 0.255, 0);
  body.add(niche);
  mesh(box(0.36, 0.3, 0.01), shadow, niche, 0, 0, 0.0);
  const gear = mesh(gearGeometry(0.075, 12, 0.025), brass, niche, 0, 0, 0.04);
  gear.name = 'hidden-gear';
  gear.visible = false;
  mesh(box(W - 0.08, 0.36, 0.02), dark, body, 0, 0.255, D / 2 - 0.03);
  const panel = new THREE.Group();
  panel.position.set(0, 0.255, D / 2 + 0.005);
  body.add(panel);
  mesh(box(0.36, 0.3, 0.02), wood, panel, 0, 0, 0);
  mesh(box(0.08, 0.02, 0.02), brass, panel, -0.13, 0, 0.015);
  // the niche is in front of the dark plinth face so it shows when the panel opens
  niche.position.z = D / 2 - 0.005;

  const anim = new Animator();
  const pushed = (id: string, v: boolean): void => {
    const g = parts[id];
    if (g) g.position.z = 0.02 - (v ? PUSH : 0);
  };
  const setOpen = (open: boolean): void => {
    panel.position.x = open ? 0.38 : 0;
    gear.visible = false; // closed: hidden behind the panel; open: already given to the player
    gear.scale.setScalar(1);
  };
  const pushTo = (id: string | undefined, v: boolean, done: () => void): void => {
    const g = id ? parts[id] : undefined;
    if (!g) return done();
    anim.to(() => g.position.z, (z) => (g.position.z = z), 0.02 - (v ? PUSH : 0), 250, done);
  };

  return {
    object: root,
    parts,
    setState(solved) {
      anim.clear();
      body.position.x = 0;
      for (const id of partIds) pushed(id, solved);
      setOpen(solved);
    },
    onEvent(e, done) {
      if (e.type === 'sequenceProgress') {
        pushTo(order[e.count - 1], true, done);
      } else if (e.type === 'sequenceReset') {
        const fin = after(partIds.length, done);
        for (const id of partIds) pushTo(id, false, fin);
      } else if (e.type === 'solved') {
        pushTo(order[order.length - 1], true, () => {});
        anim.to(() => panel.position.x, (v) => {
          panel.position.x = v;
          if (v >= GEAR_CLEAR) gear.visible = true; // the panel's edge has slid past the gear
        }, 0.38, 450, () => {
          anim.add(
            220,
            (k) => gear.scale.setScalar(1 - k * 0.9),
            () => {
              gear.visible = false;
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

registerPrefab('bookshelf', bookshelf);

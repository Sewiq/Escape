import * as THREE from 'three';
import type { Prefab } from '../api';
import { registerPrefab } from './index';
import { artManifest } from '../art';
import { Animator, artTexMat, box, hex, mesh, texMat } from './shared';

// Machine drawing pinned to a small tilted drafting board standing on the desk (anchor = desk top).
// It shows the workshop machine from the front with three levers lettered A, B, C (left to right,
// like the real machine) and a big circled number 1–3 above each, following params.order.

const BW = 0.5; // board
const BH = 0.38;
const TILT = 0.95; // radians from horizontal

/** `sheet`: a generated image of the empty paper, used instead of the flat paper and its grid. */
export function drawBlueprint(
  c: CanvasRenderingContext2D, w: number, h: number, order: string[], ink: string, paper: string,
  sheet?: CanvasImageSource,
): void {
  c.fillStyle = paper;
  c.fillRect(0, 0, w, h);
  if (sheet) {
    c.drawImage(sheet, 0, 0, w, h);
  } else {
    // faint grid
    c.strokeStyle = 'rgba(28,42,82,0.12)';
    c.lineWidth = 2;
    for (let x = 0; x < w; x += 32) {
      c.beginPath();
      c.moveTo(x, 0);
      c.lineTo(x, h);
      c.stroke();
    }
    for (let y = 0; y < h; y += 32) {
      c.beginPath();
      c.moveTo(0, y);
      c.lineTo(w, y);
      c.stroke();
    }
  }
  c.strokeStyle = ink;
  c.fillStyle = ink;
  c.lineWidth = 6;
  c.lineJoin = 'round';
  c.lineCap = 'round';
  // machine body
  const bx = w * 0.1;
  const by = h * 0.44;
  const bw = w * 0.8;
  const bh = h * 0.46;
  c.strokeRect(bx, by, bw, bh);
  // gears on the upper part
  const gear = (gx: number, gy: number, r: number, teeth: number): void => {
    c.beginPath();
    for (let i = 0; i <= teeth * 4; i++) {
      const a = (i / (teeth * 4)) * Math.PI * 2;
      const rr = i % 4 < 2 ? r : r * 0.8;
      const px = gx + Math.cos(a) * rr;
      const py = gy + Math.sin(a) * rr;
      if (i === 0) c.moveTo(px, py);
      else c.lineTo(px, py);
    }
    c.stroke();
    c.beginPath();
    c.arc(gx, gy, r * 0.22, 0, Math.PI * 2);
    c.stroke();
  };
  gear(w * 0.32, h * 0.27, h * 0.13, 10);
  gear(w * 0.52, h * 0.3, h * 0.09, 8);
  gear(w * 0.68, h * 0.24, h * 0.12, 10);
  // three levers with letters below and circled order numbers above
  const letters = ['a', 'b', 'c'];
  letters.forEach((id, i) => {
    const lx = bx + bw * (0.22 + i * 0.28);
    const pivotY = by + bh * 0.62;
    c.lineWidth = 8;
    c.beginPath();
    c.moveTo(lx, pivotY);
    c.lineTo(lx, pivotY - bh * 0.42);
    c.stroke();
    c.beginPath();
    c.arc(lx, pivotY - bh * 0.42 - 12, 14, 0, Math.PI * 2);
    c.fill();
    c.beginPath();
    c.arc(lx, pivotY, 10, 0, Math.PI * 2);
    c.fill();
    c.font = `bold ${Math.round(h * 0.15)}px Georgia, 'Times New Roman', serif`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(id.toUpperCase(), lx, by + bh * 0.84);
    // order number in a circle, in the machine's upper area next to the lever top
    const n = order.indexOf(id) + 1;
    if (n > 0) {
      const ny = by + bh * 0.12;
      const nx = lx + w * 0.09;
      c.lineWidth = 5;
      c.fillStyle = paper;
      c.beginPath();
      c.arc(nx, ny, h * 0.085, 0, Math.PI * 2);
      c.fill();
      c.stroke();
      c.fillStyle = ink;
      c.font = `bold ${Math.round(h * 0.13)}px Georgia, 'Times New Roman', serif`;
      c.fillText(String(n), nx, ny + 2);
    }
  });
  c.lineWidth = 6;
  c.strokeRect(10, 10, w - 20, h - 20);
}

export const blueprint: Prefab = (node, palette) => {
  const root = new THREE.Group();
  const order = Array.isArray(node.params?.order) ? (node.params.order as unknown[]).map(String) : [];

  const dark = palette.mat(palette.woodDark);
  const wood = palette.mat(palette.woodLight);
  const brass = palette.mat(palette.brass, { metallic: true });

  // board leaning back on a stand
  const board = new THREE.Group();
  board.position.set(0, 0.02, 0.1);
  board.rotation.x = -(Math.PI / 2 - TILT);
  root.add(board);
  mesh(box(BW, BH, 0.02), wood, board, 0, BH / 2, -0.01);
  mesh(box(BW, 0.025, 0.04), dark, board, 0, 0.0125, 0.01); // ledge
  const drawnPaper = texMat(`blueprint:${order.join('')}`, palette, palette.paper, 768, 560, (c, w, h) => {
    drawBlueprint(c, w, h, order, hex(palette.night), hex(palette.paper));
  }, { glow: 0.35 });
  const paper = artTexMat(
    `blueprint:${order.join('')}`, drawnPaper, artManifest().images['blueprint-paper'], 768, 560,
    (c, w, h, img) => drawBlueprint(c, w, h, order, hex(palette.night), hex(palette.paper), img),
  );
  mesh(box(BW - 0.04, BH - 0.06, 0.003), paper, board, 0, BH / 2 + 0.015, 0.002);
  for (const [x, y] of [[-0.21, 0.33], [0.21, 0.33]] as const) {
    mesh(box(0.016, 0.016, 0.01), brass, board, x, y, 0.006);
  }
  // back strut
  const strut = mesh(box(0.04, 0.23, 0.015), dark, root, 0, 0.08, -0.13);
  strut.rotation.x = Math.PI / 4;
  // pencil on the ledge
  const pencil = mesh(box(0.16, 0.012, 0.012), palette.mat(palette.book.yellow), root, 0.12, 0.05, 0.13);
  pencil.rotation.y = 0.1;

  const anim = new Animator();
  return {
    object: root,
    setState: () => {},
    onEvent: (_e, done) => done(),
    update: (dt) => anim.update(dt),
  };
};

registerPrefab('blueprint', blueprint);

import * as THREE from 'three';
import type { Palette } from '../api';
import { artManifest } from '../art';
import { artTexMat, box, circle, cyl, geo, hex, mesh, texMat } from './shared';

// A readable clock face shared by grandfatherClock and wallClock: cream dial, 12 bold ticks,
// numerals 12/3/6/9, a short broad hour hand and a long thin minute hand.

function handGeometry(kind: 'hour' | 'minute'): THREE.BufferGeometry {
  return geo(`hand:${kind}`, () => {
    const s = new THREE.Shape();
    if (kind === 'hour') {
      // short, broad, with a spade tip
      s.moveTo(-0.045, -0.1);
      s.lineTo(0.045, -0.1);
      s.lineTo(0.04, 0.3);
      s.lineTo(0.1, 0.36);
      s.lineTo(0, 0.52);
      s.lineTo(-0.1, 0.36);
      s.lineTo(-0.04, 0.3);
      s.closePath();
    } else {
      // long and thin, with a small counterweight tail and a narrow arrow tip
      s.moveTo(-0.022, -0.2);
      s.lineTo(0.022, -0.2);
      s.lineTo(0.018, 0.74);
      s.lineTo(0.045, 0.74);
      s.lineTo(0, 0.88);
      s.lineTo(-0.045, 0.74);
      s.lineTo(-0.018, 0.74);
      s.closePath();
    }
    return new THREE.ExtrudeGeometry(s, { depth: 0.04, bevelEnabled: false });
  });
}

// Numerals 12/3/6/9, always drawn in code so they read the same on every dial.
function numerals(c: CanvasRenderingContext2D, w: number): void {
  const cx = w / 2;
  c.fillStyle = '#2b1d12';
  c.font = `bold ${Math.round(w * 0.13)}px Georgia, 'Times New Roman', serif`;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  const labels: [string, number][] = [['12', 0], ['3', 3], ['6', 6], ['9', 9]];
  for (const [t, h] of labels) {
    const a = (h / 12) * Math.PI * 2;
    c.fillText(t, cx + Math.sin(a) * w * 0.29, cx - Math.cos(a) * w * 0.29 + w * 0.008);
  }
}

// The generated dial (art/clock-face.png) has its brass rim at this share of the image half-width;
// the image is enlarged so that the rim lands on the edge of the disc.
const ART_DIAL_RADIUS = 0.93;

export interface ClockFace {
  group: THREE.Group;
  hour: THREE.Object3D;
  minute: THREE.Object3D;
  setMinutes(m: number): void;
}

/** Face of radius 1 scaled to `radius`; front at z ≈ 0.02·radius. */
export function clockFace(palette: Palette, radius: number): ClockFace {
  const group = new THREE.Group();
  group.scale.setScalar(radius);

  const drawnDial = texMat('clock-dial', palette, palette.paper, 512, 512, (c, w) => {
    c.fillStyle = hex(palette.paper);
    c.fillRect(0, 0, w, w);
    const cx = w / 2;
    c.strokeStyle = '#3a2a1c';
    c.lineWidth = 6;
    c.beginPath();
    c.arc(cx, cx, w * 0.47, 0, Math.PI * 2);
    c.stroke();
    // minute dots
    c.fillStyle = '#6b5a48';
    for (let i = 0; i < 60; i++) {
      if (i % 5 === 0) continue;
      const a = (i / 60) * Math.PI * 2;
      c.beginPath();
      c.arc(cx + Math.sin(a) * w * 0.43, cx - Math.cos(a) * w * 0.43, 3, 0, Math.PI * 2);
      c.fill();
    }
    numerals(c, w);
  }, { glow: 0.35 });
  const dialMat = artTexMat('clock-dial', drawnDial, artManifest().images['clock-face'], 512, 512, (c, w, _h, img) => {
    c.fillStyle = hex(palette.paper);
    c.fillRect(0, 0, w, w);
    const s = w / ART_DIAL_RADIUS;
    c.drawImage(img, (w - s) / 2, (w - s) / 2, s, s);
    numerals(c, w);
  });

  const dial = mesh(circle(1, 40), dialMat, group);
  // UV of CircleGeometry maps the disc onto the full texture square, so the drawing lines up.
  dial.position.z = 0;

  const tickMat = palette.mat(0x2b1d12);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const major = i % 3 === 0;
    const len = major ? 0.17 : 0.12;
    const t = mesh(box(major ? 0.07 : 0.045, len, 0.02), tickMat, group);
    const rr = 0.86 - len / 2;
    t.position.set(Math.sin(a) * rr, Math.cos(a) * rr, 0.012);
    t.rotation.z = -a;
  }

  const handMat = palette.mat(0x1e1712);
  const hour = new THREE.Group();
  hour.name = 'hour-hand';
  mesh(handGeometry('hour'), handMat, hour).name = 'hand';
  hour.position.z = 0.03;
  const minute = new THREE.Group();
  minute.name = 'minute-hand';
  mesh(handGeometry('minute'), handMat, minute).name = 'hand';
  minute.position.z = 0.075;
  group.add(hour, minute);

  const cap = mesh(cyl(0.07, 0.07, 0.05, 10), palette.mat(palette.brass, { metallic: true }), group);
  cap.rotation.x = Math.PI / 2;
  cap.position.z = 0.12;

  const setMinutes = (m: number): void => {
    const mm = ((m % 720) + 720) % 720;
    minute.rotation.z = -((mm % 60) / 60) * Math.PI * 2;
    hour.rotation.z = -(mm / 720) * Math.PI * 2;
  };
  setMinutes(0);
  return { group, hour, minute, setMinutes };
}

// Dev-only prefab viewer. Not part of the production entry.
//   /dev/prefab-viewer.html?prefab=dresser          one prefab, framed from the front
//   /dev/prefab-viewer.html?room=hall               a whole room from its default view
//   /dev/prefab-viewer.html?node=picture-2          that node's close-up inside its room
// Add &ui=0 to hide the buttons. window.__fire(label) triggers a button; window.__tris gives triangles.
import * as THREE from 'three';
import { watchmaker } from '../src/levels/watchmaker';
import { createPalette } from '../src/scene/palette';
import { getPrefab } from '../src/scene/prefabs';
import '../src/scene/prefabs/all';
import type { PrefabInstance } from '../src/scene/api';
import type { GameEvent, NodeDef } from '../src/engine/types';

const q = new URLSearchParams(location.search);
const level = watchmaker;
const palette = createPalette();
const canvas = document.getElementById('c') as HTMLCanvasElement;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x1a120c);
const fov = Number(q.get('fov') ?? 70);
const camera = new THREE.PerspectiveCamera(fov, 1, 0.05, 50);

const instances = new Map<string, { node: NodeDef; inst: PrefabInstance }>();
const bar = document.getElementById('bar')!;
const info = document.getElementById('info')!;
if (q.get('ui') === '0') {
  bar.style.display = 'none';
  info.style.display = 'none';
}

function place(node: NodeDef, at: THREE.Object3D, origin = false): PrefabInstance {
  const inst = getPrefab(node.prefab)(node, palette);
  if (!origin) {
    inst.object.position.set(...node.position);
    inst.object.rotation.y = node.rotationY ?? 0;
  }
  at.add(inst.object);
  instances.set(node.id, { node, inst });
  return inst;
}

function lights(roomSize: [number, number, number]): void {
  scene.add(new THREE.HemisphereLight(0xffe7c2, 0x3a2414, 0.9));
  const p = new THREE.PointLight(0xffc98a, 9, 0, 1.6);
  p.position.set(0, roomSize[1] - 0.4, 0.4);
  scene.add(p);
  const p2 = new THREE.PointLight(0xffc98a, 5, 0, 1.6);
  p2.position.set(0, 1.5, roomSize[2] / 2 - 0.3);
  scene.add(p2);
}

function buildRoom(roomId: string): void {
  const room = level.rooms.find((r) => r.id === roomId)!;
  const [w, h, d] = room.size;
  lights(room.size);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(w, d), palette.mat(palette.floor));
  floor.rotation.x = -Math.PI / 2;
  scene.add(floor);
  const wallMat = palette.mat(palette.wall);
  const trim = palette.mat(palette.wallTrim);
  const walls: [number, number, number, number, number][] = [
    [w, 0, -d / 2, 0, 0],
    [d, -w / 2, 0, Math.PI / 2, 0],
    [d, w / 2, 0, -Math.PI / 2, 0],
    [w, 0, d / 2, Math.PI, 0],
  ];
  for (const [len, x, z, ry] of walls) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(len, h), wallMat);
    m.position.set(x, h / 2, z);
    m.rotation.y = ry;
    scene.add(m);
    const b = new THREE.Mesh(new THREE.BoxGeometry(len, 0.12, 0.02), trim);
    b.position.set(x, 0.06, z);
    b.rotation.y = ry;
    b.translateZ(0.01);
    scene.add(b);
  }
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(w, d), palette.mat(palette.ceiling));
  ceil.rotation.x = Math.PI / 2;
  ceil.position.y = h;
  scene.add(ceil);
  for (const n of level.nodes) if (n.room === roomId) place(n, scene);
}

let mode = '';
const prefabName = q.get('prefab');
const nodeId = q.get('node');
const roomId = q.get('room');
if (prefabName) {
  mode = `prefab ${prefabName}`;
  const node =
    level.nodes.find((n) => n.id === nodeId) ??
    level.nodes.find((n) => n.prefab === prefabName) ??
    ({ id: prefabName, room: 'x', prefab: prefabName, position: [0, 0, 0], mechanism: { kind: 'clue' } } as NodeDef);
  lights([4, 2.8, 4]);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(6, 6), palette.mat(palette.floor));
  floor.rotation.x = -Math.PI / 2;
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(6, 3), palette.mat(palette.wall));
  wall.position.set(0, 1.5, 0);
  const hung = node.position[1] > 0.3 && node.prefab !== 'blueprint';
  const g = new THREE.Group();
  scene.add(g);
  if (hung) g.position.y = node.position[1];
  if (node.prefab === 'blueprint') g.position.y = 0.76;
  scene.add(floor, wall);
  if (!hung) wall.position.z = node.prefab === 'rug' ? -2 : -0.5;
  place(node, g, true);
  const bb = new THREE.Box3().setFromObject(g);
  const size = bb.getSize(new THREE.Vector3());
  const c = bb.getCenter(new THREE.Vector3());
  const aspect = innerWidth / innerHeight;
  const vfov = (fov * Math.PI) / 180;
  const fitH = size.y / 2 / Math.tan(vfov / 2);
  const fitW = size.x / 2 / Math.tan(vfov / 2) / aspect;
  const dist = Math.max(fitH, fitW) * 1.25 + size.z / 2;
  if (node.prefab === 'rug') {
    camera.position.set(c.x, dist * 0.87, c.z + dist * 0.5);
  } else {
    camera.position.set(c.x, c.y, c.z + dist);
  }
  camera.lookAt(c);
} else if (nodeId) {
  const node = level.nodes.find((n) => n.id === nodeId)!;
  mode = `close-up ${nodeId}`;
  buildRoom(node.room);
  const v = node.view ?? { distance: 1, height: node.position[1] + 0.5 };
  const ry = (node.rotationY ?? 0) + (v.yaw ?? 0);
  const fx = Math.sin(ry);
  const fz = Math.cos(ry);
  const [x, , z] = node.position;
  if (node.prefab === 'rug') {
    // floor nodes: camera above, looking ~60° down
    camera.position.set(x, v.height + 0.4, z + v.distance * 0.6);
    camera.lookAt(x, 0, z - 0.05);
  } else {
    camera.position.set(x + fx * v.distance, v.height, z + fz * v.distance);
    camera.lookAt(x, v.height, z);
  }
} else {
  const r = roomId ?? 'hall';
  mode = `room ${r}`;
  buildRoom(r);
  const room = level.rooms.find((x) => x.id === r)!;
  const yaw = (Number(q.get('yaw') ?? 0) * Math.PI) / 180;
  camera.position.set(0, room.view.height, room.view.distance);
  const target = new THREE.Vector3(0, room.view.height - 0.2, 0).sub(camera.position);
  target.applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
  camera.lookAt(camera.position.clone().add(target));
}

function triangles(o: THREE.Object3D): number {
  let n = 0;
  o.traverse((c) => {
    if (c instanceof THREE.Mesh) {
      const g = c.geometry as THREE.BufferGeometry;
      n += (g.index ? g.index.count : g.attributes.position!.count) / 3;
    }
  });
  return n;
}
let tris = 0;
for (const { inst } of instances.values()) tris += triangles(inst.object);
info.textContent = `${mode} · ${Math.round(tris)} tris`;

// ── Event buttons ──
const actions = new Map<string, () => void>();
let running: PrefabInstance[] = [];
function fire(inst: PrefabInstance, e: GameEvent): void {
  inst.onEvent?.(e, () => console.log('done', e.type));
  running.push(inst);
}
for (const { node, inst } of instances.values()) {
  if (instances.size > 1 && !nodeId) break;
  if (nodeId && node.id !== nodeId) continue;
  const id = node.id;
  const m = node.mechanism;
  actions.set('solved', () => fire(inst, { type: 'solved', node: id }));
  actions.set('rejected', () => fire(inst, { type: 'rejected', node: id, reason: 'wrong' }));
  actions.set('state1', () => inst.setState?.(true));
  actions.set('state0', () => inst.setState?.(false));
  if (m.kind === 'take') actions.set('taken', () => fire(inst, { type: 'taken', node: id, item: m.item }));
  const seqNodes = [node, ...level.nodes.filter((n) => n.parent === id)];
  for (const sn of seqNodes) {
    if (sn.mechanism.kind === 'sequence') {
      const sm = sn.mechanism;
      for (let i = 1; i < sm.order.length; i++) {
        actions.set(`seq${i}`, () => fire(inst, { type: 'sequenceProgress', node: sn.id, count: i }));
      }
      actions.set('reset', () => fire(inst, { type: 'sequenceReset', node: sn.id }));
    }
    if (sn !== node) actions.set('child-solved', () => fire(inst, { type: 'solved', node: sn.id }));
    if (sn !== node) actions.set('child-rejected', () => fire(inst, { type: 'rejected', node: sn.id, reason: 'wrong' }));
  }
  if (inst.setDial) {
    let dial = 0;
    actions.set('dial+5', () => inst.setDial!((dial += 5)));
    actions.set('dial+60', () => inst.setDial!((dial += 60)));
    actions.set('dial275', () => inst.setDial!((dial = 275)));
  }
}
for (const [label, fn] of actions) {
  const b = document.createElement('button');
  b.textContent = label;
  b.onclick = fn;
  bar.appendChild(b);
}
(window as unknown as Record<string, unknown>).__fire = (label: string) => actions.get(label)?.();
(window as unknown as Record<string, unknown>).__tris = tris;
(window as unknown as Record<string, unknown>).__finish = () => {
  for (const inst of running) for (let i = 0; i < 20 && inst.update?.(10000); i++);
  running = [];
};

function resize(): void {
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);
resize();
let last = performance.now();
function frame(now: number): void {
  const dt = now - last;
  last = now;
  running = running.filter((i) => i.update?.(dt));
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

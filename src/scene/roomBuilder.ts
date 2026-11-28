// Builds one room from level data: shell, lights and one prefab instance per node.
import * as THREE from 'three';
import type { Id, LevelDef, NodeDef } from '../engine/types';
import type { Palette, PrefabInstance } from './api';
import { getPrefab } from './prefabs';
import { placeholder } from './prefabs/placeholder';

export interface PartRef { host: Id; node: Id; part: Id; object: THREE.Object3D }

export interface BuiltRoom {
  group: THREE.Group;
  // Instances of nodes that have their own body (prefab other than 'none').
  instances: Map<Id, PrefabInstance>;
  // Clickable parts: `host` is the node whose body carries them, `node` the node they act on.
  parts: PartRef[];
  dispose(): void;
}

// A door the player can walk through right now: its conditions are met and its key, if any, was used.
// Such doors stand ajar; locked ones are shut.
export function doorPassable(node: NodeDef, solved: Id[]): boolean {
  if (node.mechanism.kind !== 'door') return false;
  if (!(node.enabledWhen ?? []).every((id) => solved.includes(id))) return false;
  return node.mechanism.key === undefined || solved.includes(node.id);
}

const NOOP = (): void => {};

// Plays an event on an instance and runs its animation to the end at once (restoring a saved state).
function settle(inst: PrefabInstance, e: Parameters<NonNullable<PrefabInstance['onEvent']>>[0]): void {
  inst.onEvent?.(e, NOOP);
  for (let i = 0; i < 4 && inst.update?.(10_000); i++);
}

// The node whose body represents `id`: itself, or its parent for 'none' nodes.
export function hostOf(level: LevelDef, id: Id): Id {
  const node = level.nodes.find((n) => n.id === id);
  if (node && node.prefab === 'none' && node.parent !== undefined) return node.parent;
  return id;
}

function shell(size: [number, number, number], palette: Palette): THREE.Group {
  const [w, h, d] = size;
  const g = new THREE.Group();
  const plane = (pw: number, ph: number, color: number): THREE.Mesh =>
    new THREE.Mesh(new THREE.PlaneGeometry(pw, ph), palette.mat(color));

  const floor = plane(w, d, palette.floor);
  floor.rotation.x = -Math.PI / 2;
  const ceiling = plane(w, d, palette.ceiling);
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.y = h;
  const backWall = plane(w, h, palette.wall);
  backWall.position.set(0, h / 2, -d / 2);
  const left = plane(d, h, palette.wall);
  left.rotation.y = Math.PI / 2;
  left.position.set(-w / 2, h / 2, 0);
  const right = plane(d, h, palette.wall);
  right.rotation.y = -Math.PI / 2;
  right.position.set(w / 2, h / 2, 0);
  // Behind the player: nothing on it, but the wide look-around range sweeps across it.
  const front = plane(w, h, palette.wall);
  front.rotation.y = Math.PI;
  front.position.set(0, h / 2, d / 2);
  for (const m of [floor, ceiling, backWall, left, right, front]) m.name = 'shell';
  g.add(floor, ceiling, backWall, left, right, front);

  const hemi = new THREE.HemisphereLight(0xfff1dc, palette.shadow, 1.5);
  const lamp = new THREE.PointLight(palette.lampGlow, 2.5, 0, 1);
  lamp.position.set(0, h - 0.7, -0.3);
  g.add(hemi, lamp);
  return g;
}

export function buildRoom(
  level: LevelDef, roomId: Id, palette: Palette, solved: Id[], sequence: Record<Id, Id[]> = {},
): BuiltRoom {
  const room = level.rooms.find((r) => r.id === roomId);
  if (!room) throw new Error(`unknown room ${roomId}`);
  const group = new THREE.Group();
  group.add(shell(room.size, palette));

  const nodes = level.nodes.filter((n) => n.room === roomId);
  const instances = new Map<Id, PrefabInstance>();
  const parts: PartRef[] = [];

  for (const node of nodes) {
    if (node.prefab === 'none') continue;
    const inst = getPrefab(node.prefab)(node, palette);
    inst.object.position.set(...node.position);
    inst.object.rotation.y = node.rotationY ?? 0;
    inst.object.userData.nodeId = node.id;
    group.add(inst.object);
    instances.set(node.id, inst);
    if (node.mechanism.kind === 'door') inst.setState?.(doorPassable(node, solved));
    else if (solved.includes(node.id)) inst.setState?.(true);
  }

  for (const [id, inst] of instances) {
    const node = nodes.find((n) => n.id === id) as NodeDef;
    const own = node.mechanism.kind === 'sequence' ? node.mechanism.parts : [];
    for (const p of own) {
      const obj = inst.parts?.[p];
      if (obj) parts.push({ host: id, node: id, part: p, object: obj });
    }
    for (const child of nodes.filter((n) => n.parent === id && n.prefab === 'none')) {
      if (child.mechanism.kind === 'dial' && solved.includes(child.id)) inst.setDial?.(child.mechanism.target);
      // 'none' children have no body of their own: their parent shows their solved state.
      if (solved.includes(child.id)) settle(inst, { type: 'solved', node: child.id });
      if (child.mechanism.kind !== 'sequence') continue;
      // A real prefab carries its child's parts; the grey box borrows them from a placeholder.
      const borrowed = child.mechanism.parts.some((p) => !inst.parts?.[p])
        ? placeholder(child, palette).parts ?? {}
        : {};
      for (const p of child.mechanism.parts) {
        let obj = inst.parts?.[p];
        if (!obj && borrowed[p]) {
          obj = borrowed[p];
          inst.object.add(obj);
        }
        if (obj) parts.push({ host: id, node: child.id, part: p, object: obj });
      }
    }
  }

  // Sequences part-way done in a saved game: replay the progress (pressed books, pulled levers).
  for (const node of nodes) {
    if (node.mechanism.kind !== 'sequence' || solved.includes(node.id)) continue;
    const inst = instances.get(hostOf(level, node.id));
    const count = sequence[node.id]?.length ?? 0;
    for (let c = 1; inst && c <= count; c++) settle(inst, { type: 'sequenceProgress', node: node.id, count: c });
  }

  return {
    group,
    instances,
    parts,
    dispose() {
      group.traverse((o) => {
        if (o instanceof THREE.Mesh) o.geometry.dispose();
      });
      group.removeFromParent();
    },
  };
}

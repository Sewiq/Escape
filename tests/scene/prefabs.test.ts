import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { createPalette } from '../../src/scene/palette';
import { getPrefab, hasPrefab } from '../../src/scene/prefabs';
import '../../src/scene/prefabs/all';
import { placeholder } from '../../src/scene/prefabs/placeholder';
import { watchmaker } from '../../src/levels/watchmaker';
import type { GameEvent, NodeDef } from '../../src/engine/types';
import type { PrefabInstance } from '../../src/scene/api';
import { ITEM_ICONS, itemIconMarkup } from '../../src/scene/itemIcons';
import { buildRoom } from '../../src/scene/roomBuilder';

const palette = createPalette();
const real = watchmaker.nodes.filter((n) => n.prefab !== 'none');
const make = (n: NodeDef): PrefabInstance => getPrefab(n.prefab)(n, palette);

function triangles(o: THREE.Object3D): number {
  let n = 0;
  o.traverse((c) => {
    if (c instanceof THREE.Mesh) {
      const g = c.geometry as THREE.BufferGeometry;
      n += (g.index ? g.index.count : g.getAttribute('position').count) / 3;
    }
  });
  return n;
}

/** Events a node's prefab reacts to with an animation (own and forwarded child events). */
function eventsFor(n: NodeDef): GameEvent[] {
  const evs: GameEvent[] = [
    { type: 'solved', node: n.id },
    { type: 'rejected', node: n.id, reason: 'wrong' },
  ];
  if (n.mechanism.kind === 'take') evs.push({ type: 'taken', node: n.id, item: n.mechanism.item });
  for (const s of [n, ...watchmaker.nodes.filter((c) => c.parent === n.id)]) {
    if (s.mechanism.kind === 'sequence') {
      evs.push({ type: 'sequenceProgress', node: s.id, count: 1 });
      evs.push({ type: 'sequenceReset', node: s.id });
    }
    if (s !== n) evs.push({ type: 'solved', node: s.id });
  }
  return evs;
}

describe('watchmaker prefabs', () => {
  it('every node resolves to a real prefab', () => {
    for (const n of real) {
      expect(hasPrefab(n.prefab), n.prefab).toBe(true);
      expect(getPrefab(n.prefab), n.prefab).not.toBe(placeholder);
    }
  });

  it('every instance has an object with geometry', () => {
    for (const n of real) {
      const inst = make(n);
      expect(inst.object, n.id).toBeInstanceOf(THREE.Object3D);
      expect(triangles(inst.object), n.id).toBeGreaterThan(0);
    }
  });

  it('sequence nodes expose exactly their mechanism parts (on themselves or on their parent)', () => {
    const seqs = watchmaker.nodes.filter((n) => n.mechanism.kind === 'sequence');
    expect(seqs.length).toBe(2);
    for (const s of seqs) {
      if (s.mechanism.kind !== 'sequence') continue;
      const host = s.prefab === 'none' ? watchmaker.nodes.find((n) => n.id === s.parent)! : s;
      const inst = make(host);
      expect(Object.keys(inst.parts ?? {}).sort(), s.id).toEqual([...s.mechanism.parts].sort());
      for (const p of Object.values(inst.parts ?? {})) {
        const size = new THREE.Box3().setFromObject(p).getSize(new THREE.Vector3());
        expect(Math.min(size.x, size.y), `${s.id} part size`).toBeGreaterThanOrEqual(0.08);
      }
    }
  });

  it('setState(true) and setState(false) do not throw', () => {
    for (const n of real) {
      const inst = make(n);
      expect(() => inst.setState?.(true), n.id).not.toThrow();
      expect(() => inst.setState?.(false), n.id).not.toThrow();
    }
  });

  it('every event finishes: done() is called and update() eventually returns false', () => {
    for (const n of real) {
      for (const e of eventsFor(n)) {
        const inst = make(n);
        let doneCalls = 0;
        inst.onEvent?.(e, () => doneCalls++);
        let frames = 0;
        let elapsed = 0;
        while (inst.update?.(16)) {
          frames++;
          elapsed += 16;
          expect(frames, `${n.id} ${e.type}`).toBeLessThan(200);
        }
        expect(elapsed, `${n.id} ${e.type} duration`).toBeLessThanOrEqual(720);
        if (inst.onEvent) expect(doneCalls, `${n.id} ${e.type} done`).toBe(1);
      }
    }
  });

  it('wall clock: minute hand missing until solved; setDial moves the hands', () => {
    const n = watchmaker.nodes.find((x) => x.id === 'wall-clock-mount')!;
    const inst = make(n);
    const visibleHands = (): number => {
      let k = 0;
      inst.object.traverse((o) => {
        if (o.name === 'hand' && o.visible && o.parent?.visible !== false) k++;
      });
      return k;
    };
    expect(visibleHands()).toBe(1);
    inst.setState?.(true);
    expect(visibleHands()).toBe(2);
    expect(() => inst.setDial?.(275)).not.toThrow();
  });

  it('each room stays under 40 000 triangles', () => {
    for (const room of watchmaker.rooms) {
      let total = 0;
      for (const n of real.filter((x) => x.room === room.id)) total += triangles(make(n).object);
      expect(total, room.id).toBeLessThan(40_000);
    }
  });

  it('there is an icon for every item', () => {
    for (const item of watchmaker.items) {
      expect(ITEM_ICONS, item.icon).toContain(item.icon);
      expect(itemIconMarkup(item.icon)).toMatch(/^<svg[^>]*viewBox="0 0 48 48"/);
    }
  });
});

describe('bookshelf hidden gear', () => {
  const node = watchmaker.nodes.find((x) => x.id === 'bookshelf')!;
  const gearShown = (inst: PrefabInstance): boolean => {
    const g = inst.object.getObjectByName('hidden-gear');
    expect(g).toBeDefined();
    let v = true;
    for (let o: THREE.Object3D | null = g!; o; o = o.parent) v &&= o.visible;
    return v && g!.scale.x > 0.01;
  };

  it('is hidden while the panel is closed', () => {
    const inst = make(node);
    expect(gearShown(inst)).toBe(false);
    inst.setState?.(false);
    expect(gearShown(inst)).toBe(false);
  });

  it('the solved animation reveals it, then it is gone once given', () => {
    const inst = make(node);
    inst.setState?.(false);
    let seen = false;
    inst.onEvent?.({ type: 'solved', node: 'bookshelf' }, () => {});
    while (inst.update?.(16)) seen ||= gearShown(inst);
    expect(seen).toBe(true);
    expect(gearShown(inst)).toBe(false);
  });

  it('is not shown after restoring a solved shelf', () => {
    const inst = make(node);
    inst.setState?.(true);
    expect(gearShown(inst)).toBe(false);
  });
});

describe('machine', () => {
  const node = watchmaker.nodes.find((x) => x.id === 'machine-gear')!;
  const shown = (o: THREE.Object3D | undefined): boolean => {
    expect(o).toBeDefined();
    let v = true;
    for (let c: THREE.Object3D | null = o!; c; c = c.parent) v &&= c.visible;
    return v && o!.scale.x > 0.01;
  };
  const gearAngles = (inst: PrefabInstance): number[] => {
    const out: number[] = [];
    inst.object.traverse((o) => {
      if (o.name === 'train-gear') out.push(o.rotation.z);
    });
    return out;
  };

  it('the key drops into the tray on solve, then disappears once given', () => {
    const inst = make(node);
    inst.setState?.(true);
    let seen = false;
    inst.onEvent?.({ type: 'solved', node: 'machine-levers' }, () => {});
    while (inst.update?.(16)) seen ||= shown(inst.object.getObjectByName('brass-key'));
    expect(seen).toBe(true);
    expect(shown(inst.object.getObjectByName('brass-key'))).toBe(false);
  });

  it('a restored solved machine shows all levers pulled, gears turned and no key', () => {
    const fresh = make(node);
    const built = buildRoom(watchmaker, 'workshop', palette, ['machine-gear', 'machine-levers']);
    const inst = built.instances.get('machine-gear')!;
    for (const id of ['a', 'b', 'c']) expect(inst.parts![id]!.rotation.x, id).toBeGreaterThan(0.7);
    expect(shown(inst.object.getObjectByName('brass-key'))).toBe(false);
    const before = gearAngles(fresh);
    const after = gearAngles(inst);
    expect(after.length).toBe(before.length);
    expect(after.length).toBeGreaterThan(0);
    after.forEach((a, i) => expect(Math.abs(a - before[i]!), `gear ${i}`).toBeGreaterThan(0.5));
    built.dispose();
  });

  it('a fitted but unsolved machine has its levers up and no key', () => {
    const built = buildRoom(watchmaker, 'workshop', palette, ['machine-gear']);
    const inst = built.instances.get('machine-gear')!;
    for (const id of ['a', 'b', 'c']) expect(inst.parts![id]!.rotation.x, id).toBe(0);
    expect(shown(inst.object.getObjectByName('brass-key'))).toBe(false);
    built.dispose();
  });
});

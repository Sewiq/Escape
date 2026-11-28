import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { createPalette } from '../../src/scene/palette';
import { getPrefab } from '../../src/scene/prefabs';
import '../../src/scene/prefabs/all';
import { drawBlueprint } from '../../src/scene/prefabs/blueprint';
import { shapeGeometry } from '../../src/scene/prefabs/shapes';
import { watchmaker } from '../../src/levels/watchmaker';
import type { NodeDef } from '../../src/engine/types';
import type { PrefabInstance } from '../../src/scene/api';

// The clues are the "no guessing" guarantee: what the player sees must match the level data.

const palette = createPalette();
const node = (id: string): NodeDef => watchmaker.nodes.find((n) => n.id === id)!;
const make = (n: NodeDef): PrefabInstance => getPrefab(n.prefab)(n, palette);

function named(o: THREE.Object3D, name: string): THREE.Object3D[] {
  const found: THREE.Object3D[] = [];
  o.traverse((c) => {
    if (c.name === name) found.push(c);
  });
  return found;
}

/** x of the object's centre in the prefab's own frame (front faces +z, so −x is the viewer's left). */
function localX(root: THREE.Object3D, o: THREE.Object3D): number {
  root.updateMatrixWorld(true);
  const inv = root.matrixWorld.clone().invert();
  const c = new THREE.Box3().setFromObject(o).getCenter(new THREE.Vector3());
  return c.applyMatrix4(inv).x;
}

/** Clockwise angle of a clock hand from 12 o'clock, in degrees 0..360. */
function handDeg(hand: THREE.Object3D): number {
  const tip = new THREE.Vector3(0, 1, 0).applyQuaternion(hand.quaternion);
  return ((Math.atan2(tip.x, tip.y) * 180) / Math.PI + 360) % 360;
}

describe('clue geometry matches the level data', () => {
  const pictures = watchmaker.nodes.filter((n) => n.prefab === 'picture');

  it('each picture has exactly params.birds birds and the params.symbol emblem', () => {
    expect(pictures.length).toBe(3);
    for (const p of pictures) {
      const inst = make(p);
      expect(named(inst.object, 'bird').length, p.id).toBe(p.params!.birds);
      const symbols = named(inst.object, 'symbol') as THREE.Mesh[];
      expect(symbols.length, p.id).toBe(1);
      expect(symbols[0]!.geometry, p.id).toBe(shapeGeometry(String(p.params!.symbol)));
    }
  });

  it('the grandfather clock shows params.minutes: 275 is the hour hand between 4 and 5, the minute hand at 7', () => {
    const n = node('grandfather-clock');
    expect(n.params!.minutes).toBe(275);
    const inst = make(n);
    const [hour] = named(inst.object, 'hour-hand');
    const [minute] = named(inst.object, 'minute-hand');
    expect(handDeg(hour!)).toBeGreaterThan(4 * 30);
    expect(handDeg(hour!)).toBeLessThan(5 * 30);
    expect(handDeg(minute!)).toBeCloseTo(7 * 30, 5);
  });

  it('the rug stripes read left to right (−x to +x) in the order of params.stripes', () => {
    const n = node('rug');
    const inst = make(n);
    const stripes: THREE.Object3D[] = [];
    inst.object.traverse((o) => {
      if (typeof o.userData.stripe === 'string') stripes.push(o);
    });
    const order = stripes
      .sort((a, b) => localX(inst.object, a) - localX(inst.object, b))
      .map((o) => o.userData.stripe as string);
    expect(order).toEqual(n.params!.stripes);
  });

  it('each coloured book carries the mark from params.marks', () => {
    const n = node('bookshelf');
    const marks = n.params!.marks as Record<string, string>;
    const inst = make(n);
    for (const [colour, mark] of Object.entries(marks)) {
      const book = inst.parts![colour]!;
      const geos: THREE.BufferGeometry[] = [];
      book.traverse((o) => {
        if (o instanceof THREE.Mesh) geos.push(o.geometry);
      });
      expect(geos, colour).toContain(shapeGeometry(mark));
      for (const [other, otherMark] of Object.entries(marks)) {
        if (other !== colour) expect(geos, `${colour} must not carry ${other}'s mark`).not.toContain(shapeGeometry(otherMark));
      }
    }
  });

  it('the blueprint numbers the levers A, B, C (left to right) in the order of params.order', () => {
    const n = node('blueprint');
    const order = n.params!.order as string[];
    const texts: { text: string; x: number }[] = [];
    const noop = () => {};
    const ctx = new Proxy({} as Record<string, unknown>, {
      get: (_t, k) => (k === 'fillText' ? (text: string, x: number) => texts.push({ text, x }) : noop),
      set: () => true,
    }) as unknown as CanvasRenderingContext2D;
    drawBlueprint(ctx, 768, 560, order, '#000', '#fff');

    const letters = texts.filter((t) => /^[A-C]$/.test(t.text));
    expect(letters.map((t) => t.text)).toEqual(['A', 'B', 'C']);
    expect(letters.map((t) => t.x)).toEqual([...letters.map((t) => t.x)].sort((a, b) => a - b));
    const numbers = texts.filter((t) => /^\d$/.test(t.text));
    expect(numbers.length).toBe(3);
    // each number belongs to the nearest lever letter
    const numbering: Record<string, number> = {};
    for (const num of numbers) {
      const nearest = [...letters].sort((a, b) => Math.abs(a.x - num.x) - Math.abs(b.x - num.x))[0]!;
      numbering[nearest.text.toLowerCase()] = Number(num.text);
    }
    expect(numbering).toEqual(Object.fromEntries(order.map((id, i) => [id, i + 1])));
  });

  it('the machine levers a, b, c stand left to right', () => {
    const inst = make(node('machine-gear'));
    const xs = ['a', 'b', 'c'].map((id) => localX(inst.object, inst.parts![id]!));
    expect(xs[0]!).toBeLessThan(xs[1]!);
    expect(xs[1]!).toBeLessThan(xs[2]!);
  });
});

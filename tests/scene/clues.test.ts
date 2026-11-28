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

// The clues the player reads must match the level data that the solution is built from.

const palette = createPalette();
const make = (n: NodeDef): PrefabInstance => getPrefab(n.prefab)(n, palette);
const nodeOf = (id: string): NodeDef => watchmaker.nodes.find((n) => n.id === id)!;
const named = (o: THREE.Object3D, name: string): THREE.Object3D[] => {
  const out: THREE.Object3D[] = [];
  o.traverse((c) => {
    if (c.name === name) out.push(c);
  });
  return out;
};
const worldX = (o: THREE.Object3D): number => o.getWorldPosition(new THREE.Vector3()).x;
const colorOf = (o: THREE.Object3D): number =>
  ((o as THREE.Mesh).material as THREE.MeshStandardMaterial).color.getHex();

describe('picture', () => {
  const pictures = watchmaker.nodes.filter((n) => n.prefab === 'picture');

  it('the level has the three pictures', () => {
    expect(pictures.length).toBe(3);
  });

  for (const n of pictures) {
    it(`${n.id}: exactly params.birds birds and the params.symbol emblem`, () => {
      const inst = make(n);
      inst.object.updateMatrixWorld(true);
      expect(named(inst.object, 'bird').length).toBe(n.params!.birds);
      const symbols = named(inst.object, 'symbol') as THREE.Mesh[];
      expect(symbols.length).toBe(1);
      expect(symbols[0]!.geometry).toBe(shapeGeometry(String(n.params!.symbol)));
    });
  }

  it('the three symbols are different shapes', () => {
    const geos = new Set(pictures.map((n) => (named(make(n).object, 'symbol')[0] as THREE.Mesh).geometry));
    expect(geos.size).toBe(3);
  });
});

describe('grandfather clock', () => {
  /** Clock position (0..12, clockwise from 12) the hand group points at. */
  function pointsAt(hand: THREE.Object3D): number {
    const c = hand.localToWorld(new THREE.Vector3(0, 0, 0));
    const tip = hand.localToWorld(new THREE.Vector3(0, 0.5, 0));
    const a = Math.atan2(tip.x - c.x, tip.y - c.y); // clockwise from straight up
    return (((a / (Math.PI * 2)) * 12) % 12 + 12) % 12;
  }

  it('shows params.minutes = 275 (4:35): hour hand between 4 and 5, minute hand on 7', () => {
    const n = nodeOf('grandfather-clock');
    expect(n.params!.minutes).toBe(275);
    const inst = make(n);
    inst.object.updateMatrixWorld(true);
    const hour = pointsAt(named(inst.object, 'hour-hand')[0]!);
    const minute = pointsAt(named(inst.object, 'minute-hand')[0]!);
    expect(hour).toBeGreaterThan(4);
    expect(hour).toBeLessThan(5);
    expect(minute).toBeCloseTo(7, 5);
  });

  it('the hands follow the minutes in general', () => {
    const n = { ...nodeOf('grandfather-clock'), params: { minutes: 3 * 60 + 15 } };
    const inst = make(n);
    inst.object.updateMatrixWorld(true);
    expect(pointsAt(named(inst.object, 'hour-hand')[0]!)).toBeCloseTo(3.25, 5);
    expect(pointsAt(named(inst.object, 'minute-hand')[0]!)).toBeCloseTo(3, 5);
  });
});

describe('rug', () => {
  it('stripes from -x to +x follow params.stripes, each in its colour with its mark', () => {
    const n = nodeOf('rug');
    const stripes = n.params!.stripes as string[];
    const marks = n.params!.marks as Record<string, string>;
    const inst = make(n);
    inst.object.updateMatrixWorld(true);
    const built = named(inst.object, 'stripe').sort((a, b) => worldX(a) - worldX(b));
    expect(built.map((s) => s.userData.color)).toEqual(stripes);
    built.forEach((s, i) => expect(colorOf(s), stripes[i]).toBe(palette.book[stripes[i] as 'red']));
    const markMeshes = named(inst.object, 'stripe-mark') as THREE.Mesh[];
    for (const [i, col] of stripes.entries()) {
      const x = worldX(built[i]!);
      const onStripe = markMeshes.filter((m) => Math.abs(worldX(m) - x) < 0.01);
      expect(onStripe.length, col).toBe(2);
      for (const m of onStripe) expect(m.geometry, col).toBe(shapeGeometry(marks[col]!));
    }
  });
});

describe('bookshelf', () => {
  it('each coloured book is in its colour and carries params.marks on its spine', () => {
    const n = nodeOf('bookshelf');
    const marks = n.params!.marks as Record<string, string>;
    const inst = make(n);
    for (const id of ['red', 'green', 'blue', 'yellow']) {
      const book = inst.parts![id]!;
      const mark = named(book, 'mark') as THREE.Mesh[];
      expect(mark.length, id).toBe(1);
      expect(mark[0]!.geometry, id).toBe(shapeGeometry(marks[id]!));
      const cover = book.children.find((c) => c instanceof THREE.Mesh && c.name === '')!;
      expect(colorOf(cover), id).toBe(palette.book[id as 'red']);
    }
  });
});

describe('blueprint', () => {
  /** Records the text drawn on a fake 2D canvas. */
  function recordText(order: string[]): { text: string; x: number; y: number }[] {
    const texts: { text: string; x: number; y: number }[] = [];
    const ctx = new Proxy({} as Record<string | symbol, unknown>, {
      get(target, key) {
        if (key === 'fillText') return (text: string, x: number, y: number) => texts.push({ text, x, y });
        if (key in target) return target[key];
        return () => {};
      },
      set(target, key, value) {
        target[key] = value;
        return true;
      },
    }) as unknown as CanvasRenderingContext2D;
    drawBlueprint(ctx, 768, 560, order, '#000', '#fff');
    return texts;
  }

  it('the circled number over each lever letter equals its place in params.order', () => {
    const order = nodeOf('blueprint').params!.order as string[];
    expect(order).toEqual(['c', 'a', 'b']);
    const texts = recordText(order);
    const letters = texts.filter((t) => /^[A-C]$/.test(t.text)).sort((a, b) => a.x - b.x);
    expect(letters.map((t) => t.text)).toEqual(['A', 'B', 'C']); // left to right, like the machine
    const numbers = texts.filter((t) => /^\d$/.test(t.text));
    expect(numbers.length).toBe(3);
    // each number belongs to the nearest letter column
    const numberFor = (letter: { x: number }): number => {
      const near = [...numbers].sort((p, q) => Math.abs(p.x - letter.x) - Math.abs(q.x - letter.x))[0]!;
      return Number(near.text);
    };
    const shown = Object.fromEntries(letters.map((l) => [l.text.toLowerCase(), numberFor(l)]));
    expect(shown).toEqual(Object.fromEntries(order.map((id, i) => [id, i + 1])));
  });
});

describe('machine', () => {
  it('lever parts are ordered a, b, c from left to right', () => {
    const inst = make(nodeOf('machine-gear'));
    inst.object.updateMatrixWorld(true);
    const xs = ['a', 'b', 'c'].map((id) => worldX(inst.parts![id]!));
    expect(xs[0]).toBeLessThan(xs[1]!);
    expect(xs[1]).toBeLessThan(xs[2]!);
  });
});

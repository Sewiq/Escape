import { describe, expect, test } from 'vitest';
import { playSolution, validateLevel } from '../../src/engine/validate';
import { watchmaker } from '../../src/levels/watchmaker';
import { LEVELS } from '../../src/levels';

test('watchmaker level is valid', () => expect(validateLevel(watchmaker)).toEqual([]));

test('solution escapes without a single rejected action', () => {
  const r = playSolution(watchmaker);
  expect(r.state.escaped).toBe(true);
  expect(r.rejected).toEqual([]);
});

test('inventory is empty at the end (every item used)', () =>
  expect(playSolution(watchmaker).state.inventory).toEqual([]));

test('has 3 rooms and the pinned puzzle values', () => {
  expect(watchmaker.rooms.map((r) => r.id)).toEqual(['hall', 'study', 'workshop']);
  const mech = (id: string) => watchmaker.nodes.find((n) => n.id === id)!.mechanism;
  expect(mech('study-lock')).toMatchObject({ kind: 'code', code: '352' });
  expect(mech('wall-clock-dial')).toMatchObject({ kind: 'dial', target: 275, step: 5 });
  expect(mech('bookshelf')).toMatchObject({ order: ['blue', 'red', 'yellow', 'green'] });
  expect(mech('machine-levers')).toMatchObject({ order: ['c', 'a', 'b'] });
});

test('clues match the answers they point to', () => {
  const p = (id: string) => watchmaker.nodes.find((n) => n.id === id)!.params as any;
  expect([p('picture-1').birds, p('picture-2').birds, p('picture-3').birds].join('')).toBe('352');
  expect(p('grandfather-clock').minutes).toBe(275);
  expect(p('rug').stripes).toEqual(['blue', 'red', 'yellow', 'green']);
  expect(p('blueprint').order).toEqual(['c', 'a', 'b']);
});

test('LEVELS starts with the watchmaker house', () => expect(LEVELS[0]).toBe(watchmaker));

describe('layout', () => {
  // Decor: clue nodes without a view (desk, lamp, window, workbench, shelf).
  const isDecor = (n: (typeof watchmaker.nodes)[number]) => n.mechanism.kind === 'clue' && n.view === undefined;

  test('no two interactive nodes in the same room share a position (child nodes excepted)', () => {
    const interactive = watchmaker.nodes.filter((n) => !isDecor(n) && n.parent === undefined);
    for (const room of watchmaker.rooms) {
      const keys = interactive.filter((n) => n.room === room.id).map((n) => n.position.join(','));
      expect(new Set(keys).size, room.id).toBe(keys.length);
    }
  });

  test('child nodes share the position of their parent and have no prefab or view', () => {
    for (const n of watchmaker.nodes.filter((n) => n.parent !== undefined)) {
      const parent = watchmaker.nodes.find((p) => p.id === n.parent)!;
      expect(n.position, n.id).toEqual(parent.position);
      expect(n.prefab, n.id).toBe('none');
      expect(n.view, n.id).toBeUndefined();
    }
  });

  test('every node position lies within its room bounds', () => {
    for (const n of watchmaker.nodes) {
      const [w, h, d] = watchmaker.rooms.find((r) => r.id === n.room)!.size;
      const [x, y, z] = n.position;
      expect(Math.abs(x), n.id).toBeLessThanOrEqual(w / 2);
      expect(y, n.id).toBeGreaterThanOrEqual(0);
      expect(y, n.id).toBeLessThanOrEqual(h);
      expect(Math.abs(z), n.id).toBeLessThanOrEqual(d / 2);
    }
  });

  test('at most 3 decor nodes per room', () => {
    for (const room of watchmaker.rooms) {
      expect(watchmaker.nodes.filter((n) => n.room === room.id && isDecor(n)).length, room.id).toBeLessThanOrEqual(3);
    }
  });
});

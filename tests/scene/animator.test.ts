import { expect, it, vi } from 'vitest';
import { createPalette } from '../../src/scene/palette';
import { getPrefab } from '../../src/scene/prefabs';
import '../../src/scene/prefabs/all';
import { Animator } from '../../src/scene/prefabs/shared';
import { watchmaker } from '../../src/levels/watchmaker';
import type { GameEvent } from '../../src/engine/types';

const palette = createPalette();
const make = (id: string) => {
  const n = watchmaker.nodes.find((x) => x.id === id)!;
  return getPrefab(n.prefab)(n, palette);
};

it('clear() finishes tweens at their end state and calls each done once, chained ones too', () => {
  const anim = new Animator();
  const values: number[] = [];
  const second = vi.fn();
  const first = vi.fn(() => anim.add(300, (k) => values.push(k), second));
  anim.add(300, (k) => values.push(k), first);
  anim.update(100);
  anim.clear();
  expect(first).toHaveBeenCalledTimes(1);
  expect(second).toHaveBeenCalledTimes(1);
  expect(values.at(-1)).toBe(1);
  expect(anim.update(16)).toBe(false);
  anim.clear();
  expect(first).toHaveBeenCalledTimes(1);
});

const cases: [string, GameEvent][] = [
  ['door-workshop', { type: 'solved', node: 'door-workshop' }],
  ['wall-clock-mount', { type: 'solved', node: 'wall-clock-dial' }],
  ['machine-gear', { type: 'solved', node: 'machine-levers' }],
  ['bookshelf', { type: 'sequenceProgress', node: 'bookshelf', count: 1 }],
];

it.each(cases)('%s: setState during an animation still calls done exactly once', (id, e) => {
  const inst = make(id);
  const done = vi.fn();
  inst.onEvent?.(e, done);
  expect(inst.update?.(50)).toBe(true);
  inst.setState?.(true);
  expect(done).toHaveBeenCalledTimes(1);
  expect(inst.update?.(16) ?? false).toBe(false);
  inst.update?.(10_000);
  expect(done).toHaveBeenCalledTimes(1);
});

it('wall clock and machine react only to their own child, not to any other solved node', () => {
  for (const id of ['wall-clock-mount', 'machine-gear']) {
    const inst = make(id);
    const done = vi.fn();
    inst.onEvent?.({ type: 'solved', node: 'coat' }, done);
    expect(done, id).toHaveBeenCalledTimes(1);
    expect(inst.update?.(16) ?? false, id).toBe(false);
  }
});

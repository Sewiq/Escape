import { expect, test } from 'vitest';
import { watchmaker } from '../../src/levels/watchmaker';
import { doorPassable } from '../../src/scene/roomBuilder';

const node = (id: string) => watchmaker.nodes.find((n) => n.id === id)!;

test('doors without a key stand open once their condition is solved', () => {
  expect(doorPassable(node('door-study'), [])).toBe(false);
  expect(doorPassable(node('door-study'), ['study-lock'])).toBe(true);
  expect(doorPassable(node('door-hall-s'), [])).toBe(true);
  expect(doorPassable(node('door-study-w'), [])).toBe(true);
});

test('key doors stay shut until unlocked', () => {
  expect(doorPassable(node('door-workshop'), [])).toBe(false);
  expect(doorPassable(node('door-workshop'), ['door-workshop'])).toBe(true);
  expect(doorPassable(node('door-exit'), [])).toBe(false);
});

test('non-doors are never passable', () => {
  expect(doorPassable(node('coat'), ['coat'])).toBe(false);
});

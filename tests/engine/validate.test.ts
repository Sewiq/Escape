import { describe, expect, test } from 'vitest';
import { initialState } from '../../src/engine/reduce';
import { playSolution, validateLevel } from '../../src/engine/validate';
import type { LevelDef, NodeDef } from '../../src/engine/types';
import { tinyLevel, tinyLevelWithPebble } from './fixtures';

const node = (id: string): NodeDef => tinyLevel.nodes.find((n) => n.id === id)!;
const withNodes = (nodes: NodeDef[]): LevelDef => ({ ...tinyLevel, nodes });
const replaceNode = (id: string, patch: Partial<NodeDef>): LevelDef =>
  withNodes(tinyLevel.nodes.map((n) => (n.id === id ? { ...n, ...patch } : n)));

// Adds a node together with its hint entry, so the only possible error is the one under test.
const withHintedNode = (extra: NodeDef): LevelDef => ({
  ...withNodes([...tinyLevel.nodes, extra]),
  hints: [...tinyLevel.hints, { node: extra.id, texts: ['a', 'b', 'c'] }],
});

function expectError(level: LevelDef, pattern: RegExp) {
  const errors = validateLevel(level);
  expect(errors.length).toBeGreaterThan(0);
  expect(errors.join()).toMatch(pattern);
}

describe('playSolution', () => {
  test('replays the solution to escape without rejections', () => {
    const { state, rejected } = playSolution(tinyLevel);
    expect(state.escaped).toBe(true);
    expect(rejected).toEqual([]);
  });
  test('starts from initialState and collects rejected events', () => {
    const bad: LevelDef = { ...tinyLevel, solution: [{ type: 'tap', node: 'box' }] };
    const { state, rejected } = playSolution(bad);
    expect(rejected).toEqual([{ type: 'rejected', node: 'box', reason: 'needsItem' }]);
    expect(state).toEqual(initialState(bad));
  });
});

describe('validateLevel', () => {
  test('tinyLevel is valid', () => {
    expect(validateLevel(tinyLevel)).toEqual([]);
  });
  test('duplicate node id', () => expectError(withNodes([...tinyLevel.nodes, node('coat')]), /duplicate node id "coat"/));
  test('duplicate item id', () =>
    expectError({ ...tinyLevel, items: [...tinyLevel.items, tinyLevel.items[0]!] }, /duplicate item id "key"/));
  test('duplicate room id', () =>
    expectError({ ...tinyLevel, rooms: [...tinyLevel.rooms, tinyLevel.rooms[0]!] }, /duplicate room id "a"/));
  test('unknown room', () => expectError(replaceNode('coat', { room: 'zzz' }), /node "coat": unknown room "zzz"/));
  test('unknown parent', () => expectError(replaceNode('coat', { parent: 'ghost-parent' }), /node "coat": unknown parent "ghost-parent"/));
  test('unknown enabledWhen', () => expectError(replaceNode('box', { enabledWhen: ['ghost-dep'] }), /node "box": unknown enabledWhen node "ghost-dep"/));
  test('unknown item in take', () =>
    expectError(replaceNode('coat', { mechanism: { kind: 'take', item: 'ghost-item' } }), /node "coat": unknown item "ghost-item"/));
  test('unknown door key', () =>
    expectError(replaceNode('exit', { mechanism: { kind: 'door', to: 'EXIT', key: 'ghost-key' } }), /node "exit": unknown item "ghost-key"/));
  test('unknown door target room', () =>
    expectError(replaceNode('door-ab', { mechanism: { kind: 'door', to: 'ghost-room' } }), /node "door-ab": unknown target room "ghost-room"/));
  test('sequence order not a permutation of parts', () => {
    const level = withHintedNode({
      id: 'seq', room: 'a', prefab: 'p', position: [0, 0, 0],
      mechanism: { kind: 'sequence', parts: ['x', 'y'], order: ['x', 'x'], effects: [] },
    });
    expectError(level, /node "seq": sequence order is not a permutation/);
  });
  test('code with non-digits', () => {
    const level = withHintedNode(
      { id: 'cd', room: 'a', prefab: 'p', position: [0, 0, 0], mechanism: { kind: 'code', code: '12a4', effects: [] } },
    );
    expectError(level, /node "cd": code "12a4" is not all digits/);
  });
  test('dial target not a multiple of step', () => {
    const level = withHintedNode(
      { id: 'dl', room: 'a', prefab: 'p', position: [0, 0, 0], mechanism: { kind: 'dial', target: 7, step: 5, effects: [] } },
    );
    expectError(level, /node "dl": dial target 7 must be a multiple of step 5/);
  });
  test('dial target out of range', () => {
    const level = withHintedNode(
      { id: 'dl2', room: 'a', prefab: 'p', position: [0, 0, 0], mechanism: { kind: 'dial', target: 720, step: 5, effects: [] } },
    );
    expectError(level, /node "dl2": dial target 720 must be a multiple of step 5 within 0\.\.719/);
  });
  test('item given by nothing', () =>
    expectError({ ...tinyLevel, items: [...tinyLevel.items, { id: 'orphan', name: 'n', icon: 'i' }] }, /item "orphan": given by nothing/));
  test('item used by nothing', () => expectError(tinyLevelWithPebble, /item "pebble": used by nothing/));
  test('node without hint entry', () =>
    expectError({ ...tinyLevel, hints: tinyLevel.hints.filter((h) => h.node !== 'box') }, /node "box": missing hint entry/));
  test('hint for unknown node', () =>
    expectError({ ...tinyLevel, hints: [...tinyLevel.hints, { node: 'ghost-hint', texts: ['a', 'b', 'c'] }] }, /hint: unknown node "ghost-hint"/));
  test('solution that does not escape', () => {
    const errors = validateLevel({ ...tinyLevel, solution: tinyLevel.solution.slice(0, 3) });
    expect(errors.join()).toMatch(/level "tiny": solution does not end escaped/);
  });
  test('solution with a rejected action', () =>
    expectError({ ...tinyLevel, solution: [{ type: 'tap', node: 'box' }, ...tinyLevel.solution] }, /solution: node "box" rejected \(needsItem\)/));
  test('non-clue node left unsolved after the solution', () => {
    const level = withNodes([
      ...tinyLevel.nodes,
      { id: 'extra', room: 'a', prefab: 'p', position: [0, 0, 0], mechanism: { kind: 'take', item: 'key' } },
    ]);
    expectError({ ...level, hints: [...level.hints, { node: 'extra', texts: ['a', 'b', 'c'] }] }, /node "extra": not solved after the solution/);
  });
  test('does not throw on a broken level', () => {
    const broken: LevelDef = { ...replaceNode('coat', { room: 'zzz' }), startRoom: 'nowhere' };
    expect(() => validateLevel(broken)).not.toThrow();
  });
  test('collects all errors', () => {
    const level = { ...replaceNode('coat', { room: 'zzz' }), items: [...tinyLevel.items, tinyLevel.items[0]!] };
    const joined = validateLevel(level).join('\n');
    expect(joined).toMatch(/duplicate item id "key"/);
    expect(joined).toMatch(/node "coat": unknown room "zzz"/);
  });
});

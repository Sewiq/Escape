import type { LevelDef } from '../../src/engine/types';

export const tinyLevel: LevelDef = {
  id: 'tiny',
  title: 'tiny.title',
  startRoom: 'a',
  rooms: [
    { id: 'a', name: 'room.a', size: [4, 3, 4], view: { distance: 3, height: 1.5 } },
    { id: 'b', name: 'room.b', size: [4, 3, 4], view: { distance: 3, height: 1.5 } },
  ],
  items: [
    { id: 'key', name: 'item.key', icon: 'key' },
    { id: 'gem', name: 'item.gem', icon: 'gem' },
  ],
  nodes: [
    {
      id: 'coat',
      room: 'a',
      prefab: 'coat',
      position: [0, 0, 0],
      mechanism: { kind: 'take', item: 'key' },
    },
    {
      id: 'box',
      room: 'a',
      prefab: 'box',
      position: [1, 0, 0],
      mechanism: {
        kind: 'useItem',
        item: 'key',
        consume: true,
        effects: [{ type: 'giveItem', item: 'gem' }],
      },
    },
    {
      id: 'door-ab',
      room: 'a',
      prefab: 'door',
      position: [2, 0, 0],
      enabledWhen: ['box'],
      mechanism: { kind: 'door', to: 'b' },
    },
    {
      id: 'exit',
      room: 'b',
      prefab: 'door',
      position: [0, 0, 0],
      mechanism: { kind: 'door', to: 'EXIT', key: 'gem' },
    },
  ],
  hints: [
    { node: 'coat', texts: ['hint.coat.1', 'hint.coat.2', 'hint.coat.3'] },
    { node: 'box', texts: ['hint.box.1', 'hint.box.2', 'hint.box.3'] },
    { node: 'exit', texts: ['hint.exit.1', 'hint.exit.2', 'hint.exit.3'] },
  ],
  solution: [
    { type: 'tap', node: 'coat' },
    { type: 'select', item: 'key' },
    { type: 'tap', node: 'box' },
    { type: 'tap', node: 'door-ab' },
    { type: 'select', item: 'gem' },
    { type: 'tap', node: 'exit' },
  ],
};

export const tinyLevelWithPebble: LevelDef = {
  ...tinyLevel,
  items: [...tinyLevel.items, { id: 'pebble', name: 'item.pebble', icon: 'pebble' }],
  nodes: [
    ...tinyLevel.nodes,
    { id: 'floor', room: 'b', prefab: 'floor', position: [1, 0, 0], mechanism: { kind: 'take', item: 'pebble' } },
  ],
};

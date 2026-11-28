import type { HintDef, LevelDef } from '../engine/types';

// Room coordinates: origin at floor centre, x right, y up, z toward the default camera.
// Standing furniture: position = centre of the base, set in from the wall by half its depth.
// Hung objects and doors: position on the wall plane.
const BACK = 0;
const LEFT = Math.PI / 2;
const RIGHT = -Math.PI / 2;

const marks = { red: 'circle', green: 'triangle', blue: 'square', yellow: 'diamond' };

const hint = (node: string): HintDef => ({
  node,
  texts: [`hint.${node}.1`, `hint.${node}.2`, `hint.${node}.3`],
});

export const watchmaker: LevelDef = {
  id: 'watchmaker',
  title: 'level.watchmaker.title',
  startRoom: 'hall',
  rooms: [
    { id: 'hall', name: 'room.hall', size: [4, 2.8, 4], view: { distance: 1.9, height: 1.6 } },
    { id: 'study', name: 'room.study', size: [4.5, 2.8, 4], view: { distance: 1.9, height: 1.6 } },
    { id: 'workshop', name: 'room.workshop', size: [4, 2.8, 3.5], view: { distance: 1.65, height: 1.6 } },
  ],
  items: [
    { id: 'small-key', name: 'item.small-key', icon: 'key-small' },
    { id: 'clock-hand', name: 'item.clock-hand', icon: 'clock-hand' },
    { id: 'gear', name: 'item.gear', icon: 'gear' },
    { id: 'workshop-key', name: 'item.workshop-key', icon: 'key-iron' },
    { id: 'brass-key', name: 'item.brass-key', icon: 'key-brass' },
  ],
  nodes: [
    // ── Hall (4 × 4): back wall z = -2, left x = -2, right x = 2 ──
    {
      id: 'coat', room: 'hall', prefab: 'coatRack',
      position: [1.0, 1.5, -2], rotationY: BACK,
      view: { distance: 1.0, height: 1.4 },
      mechanism: { kind: 'take', item: 'small-key' },
    },
    {
      id: 'dresser', room: 'hall', prefab: 'dresser',
      position: [1.75, 0, -1.3], rotationY: RIGHT,
      view: { distance: 1.0, height: 0.8 },
      mechanism: { kind: 'useItem', item: 'small-key', consume: true, effects: [{ type: 'giveItem', item: 'clock-hand' }] },
    },
    {
      id: 'picture-1', room: 'hall', prefab: 'picture', params: { birds: 3, symbol: 'moon' },
      position: [-2, 1.6, -1.1], rotationY: LEFT,
      view: { distance: 0.55, height: 1.6 },
      mechanism: { kind: 'clue' },
    },
    {
      id: 'picture-2', room: 'hall', prefab: 'picture', params: { birds: 5, symbol: 'sun' },
      position: [-2, 1.6, -0.3], rotationY: LEFT,
      view: { distance: 0.55, height: 1.6 },
      mechanism: { kind: 'clue' },
    },
    {
      id: 'picture-3', room: 'hall', prefab: 'picture', params: { birds: 2, symbol: 'star' },
      position: [-2, 1.6, 0.5], rotationY: LEFT,
      view: { distance: 0.55, height: 1.6 },
      mechanism: { kind: 'clue' },
    },
    {
      id: 'grandfather-clock', room: 'hall', prefab: 'grandfatherClock', params: { minutes: 275 },
      position: [-1.3, 0, -1.8], rotationY: BACK,
      view: { distance: 1.1, height: 1.6 },
      mechanism: { kind: 'clue' },
    },
    {
      id: 'study-lock', room: 'hall', prefab: 'codeLock', params: { symbols: ['moon', 'sun', 'star'] },
      position: [2, 1.3, -0.3], rotationY: RIGHT,
      mechanism: { kind: 'code', code: '352', effects: [] },
    },
    {
      id: 'door-study', room: 'hall', prefab: 'door',
      position: [2, 0, 0.6], rotationY: RIGHT,
      enabledWhen: ['study-lock'],
      mechanism: { kind: 'door', to: 'study' },
    },
    {
      id: 'door-exit', room: 'hall', prefab: 'door',
      position: [0, 0, -2], rotationY: BACK,
      mechanism: { kind: 'door', to: 'EXIT', key: 'brass-key' },
    },
    { id: 'hall-lamp', room: 'hall', prefab: 'lamp', position: [-1.7, 0, 1.4], rotationY: LEFT, mechanism: { kind: 'clue' } },

    // ── Study (4.5 × 4): back wall z = -2, left x = -2.25, right x = 2.25 ──
    {
      id: 'door-hall-s', room: 'study', prefab: 'door',
      position: [-2.25, 0, 0.6], rotationY: LEFT,
      mechanism: { kind: 'door', to: 'hall' },
    },
    {
      id: 'rug', room: 'study', prefab: 'rug', params: { stripes: ['blue', 'red', 'yellow', 'green'], marks },
      position: [0, 0, 0.2], rotationY: BACK,
      view: { distance: 1.2, height: 1.4 },
      mechanism: { kind: 'clue' },
    },
    {
      id: 'bookshelf', room: 'study', prefab: 'bookshelf', params: { marks },
      position: [-1.2, 0, -1.8], rotationY: BACK,
      view: { distance: 1.2, height: 1.2 },
      mechanism: {
        kind: 'sequence', parts: ['red', 'green', 'blue', 'yellow'], order: ['blue', 'red', 'yellow', 'green'],
        effects: [{ type: 'giveItem', item: 'gear' }],
      },
    },
    {
      id: 'wall-clock-mount', room: 'study', prefab: 'wallClock',
      position: [0.3, 1.8, -2], rotationY: BACK,
      view: { distance: 0.9, height: 1.8 },
      mechanism: { kind: 'useItem', item: 'clock-hand', consume: true, effects: [] },
    },
    {
      id: 'wall-clock-dial', room: 'study', prefab: 'none', parent: 'wall-clock-mount',
      position: [0.3, 1.8, -2], rotationY: BACK,
      enabledWhen: ['wall-clock-mount'],
      mechanism: { kind: 'dial', target: 275, step: 5, effects: [{ type: 'giveItem', item: 'workshop-key' }] },
    },
    { id: 'study-desk', room: 'study', prefab: 'desk', position: [1.45, 0, -1.65], rotationY: BACK, mechanism: { kind: 'clue' } },
    {
      id: 'blueprint', room: 'study', prefab: 'blueprint', params: { order: ['c', 'a', 'b'] },
      position: [1.45, 0.76, -1.65], rotationY: BACK,
      view: { distance: 0.7, height: 1.2 },
      mechanism: { kind: 'clue' },
    },
    {
      id: 'door-workshop', room: 'study', prefab: 'door',
      position: [2.25, 0, 0.6], rotationY: RIGHT,
      mechanism: { kind: 'door', to: 'workshop', key: 'workshop-key' },
    },
    { id: 'study-lamp', room: 'study', prefab: 'lamp', position: [-1.95, 0, -0.7], rotationY: LEFT, mechanism: { kind: 'clue' } },
    { id: 'study-window', room: 'study', prefab: 'window', position: [2.25, 1.5, -1.0], rotationY: RIGHT, mechanism: { kind: 'clue' } },

    // ── Workshop (4 × 3.5): back wall z = -1.75, left x = -2, right x = 2 ──
    {
      id: 'door-study-w', room: 'workshop', prefab: 'door',
      position: [-2, 0, 0.5], rotationY: LEFT,
      mechanism: { kind: 'door', to: 'study' },
    },
    {
      id: 'machine-gear', room: 'workshop', prefab: 'machine',
      position: [0, 0, -1.4], rotationY: BACK,
      view: { distance: 1.3, height: 1.2 },
      mechanism: { kind: 'useItem', item: 'gear', consume: true, effects: [] },
    },
    {
      id: 'machine-levers', room: 'workshop', prefab: 'none', parent: 'machine-gear',
      position: [0, 0, -1.4], rotationY: BACK,
      enabledWhen: ['machine-gear'],
      mechanism: {
        kind: 'sequence', parts: ['a', 'b', 'c'], order: ['c', 'a', 'b'],
        effects: [{ type: 'giveItem', item: 'brass-key' }],
      },
    },
    { id: 'workshop-bench', room: 'workshop', prefab: 'workbench', position: [1.65, 0, -0.2], rotationY: RIGHT, mechanism: { kind: 'clue' } },
    { id: 'workshop-shelf', room: 'workshop', prefab: 'shelf', position: [1.2, 1.7, -1.75], rotationY: BACK, mechanism: { kind: 'clue' } },
    { id: 'workshop-lamp', room: 'workshop', prefab: 'lamp', position: [-1.65, 0, -1.4], rotationY: LEFT, mechanism: { kind: 'clue' } },
  ],
  hints: [
    'coat', 'dresser', 'study-lock', 'bookshelf', 'wall-clock-mount', 'wall-clock-dial',
    'door-workshop', 'machine-gear', 'machine-levers', 'door-exit',
  ].map(hint),
  solution: [
    { type: 'tap', node: 'coat' },
    { type: 'select', item: 'small-key' },
    { type: 'tap', node: 'dresser' },
    { type: 'enterCode', node: 'study-lock', code: '352' },
    { type: 'tap', node: 'door-study' },
    { type: 'press', node: 'bookshelf', part: 'blue' },
    { type: 'press', node: 'bookshelf', part: 'red' },
    { type: 'press', node: 'bookshelf', part: 'yellow' },
    { type: 'press', node: 'bookshelf', part: 'green' },
    { type: 'select', item: 'clock-hand' },
    { type: 'tap', node: 'wall-clock-mount' },
    { type: 'setDial', node: 'wall-clock-dial', minutes: 275 },
    { type: 'select', item: 'workshop-key' },
    { type: 'tap', node: 'door-workshop' }, // unlocks (consumes the key)
    { type: 'tap', node: 'door-workshop' }, // walks through
    { type: 'select', item: 'gear' },
    { type: 'tap', node: 'machine-gear' },
    { type: 'press', node: 'machine-levers', part: 'c' },
    { type: 'press', node: 'machine-levers', part: 'a' },
    { type: 'press', node: 'machine-levers', part: 'b' },
    { type: 'tap', node: 'door-study-w' },
    { type: 'tap', node: 'door-hall-s' },
    { type: 'select', item: 'brass-key' },
    { type: 'tap', node: 'door-exit' },
  ],
};

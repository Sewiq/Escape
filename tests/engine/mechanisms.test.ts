import { describe, expect, test } from 'vitest';
import { initialState, reduce } from '../../src/engine/reduce';
import type { Action, GameEvent, LevelDef } from '../../src/engine/types';

const level: LevelDef = {
  id: 'mech',
  title: 'mech.title',
  startRoom: 'r',
  rooms: [
    { id: 'r', name: 'room.r', size: [4, 3, 4], view: { distance: 3, height: 1.5 } },
    { id: 'other', name: 'room.other', size: [4, 3, 4], view: { distance: 3, height: 1.5 } },
  ],
  items: [
    { id: 'k1', name: 'item.k1', icon: 'key' },
    { id: 'k2', name: 'item.k2', icon: 'key' },
    { id: 'k3', name: 'item.k3', icon: 'key' },
  ],
  nodes: [
    {
      id: 'lock', room: 'r', prefab: 'lock', position: [0, 0, 0],
      mechanism: { kind: 'code', code: '352', effects: [{ type: 'giveItem', item: 'k1' }] },
    },
    {
      id: 'books', room: 'r', prefab: 'books', position: [1, 0, 0],
      mechanism: {
        kind: 'sequence', parts: ['r', 'g', 'b', 'y'], order: ['b', 'r', 'y', 'g'],
        effects: [{ type: 'giveItem', item: 'k2' }],
      },
    },
    {
      id: 'clock', room: 'r', prefab: 'clock', position: [2, 0, 0],
      mechanism: { kind: 'dial', target: 275, step: 5, effects: [{ type: 'giveItem', item: 'k3' }] },
    },
    {
      id: 'gated', room: 'r', prefab: 'lock', position: [3, 0, 0], enabledWhen: ['lock'],
      mechanism: { kind: 'code', code: '111', effects: [] },
    },
    {
      id: 'faraway', room: 'other', prefab: 'lock', position: [0, 0, 0],
      mechanism: { kind: 'code', code: '000', effects: [] },
    },
  ],
  hints: [],
  solution: [],
};

const playOn = (actions: Action[]) =>
  actions.reduce((s, a) => reduce(level, s, a).state, initialState(level));
const press = (part: string): Action => ({ type: 'press', node: 'books', part });
const dial = (minutes: number): Action => ({ type: 'setDial', node: 'clock', minutes });
const code = (c: string, node = 'lock'): Action => ({ type: 'enterCode', node, code: c });
const solveBooks: Action[] = ['b', 'r', 'y', 'g'].map(press);

describe('code lock', () => {
  test('code 352 solves, 353 is rejected as wrong', () => {
    const s0 = initialState(level);
    const ok = reduce(level, s0, code('352'));
    expect(ok.state.solved).toEqual(['lock']);
    expect(ok.state.inventory).toEqual(['k1']);
    expect(ok.events).toEqual([
      { type: 'solved', node: 'lock' },
      { type: 'given', node: 'lock', item: 'k1' },
    ]);
    const bad = reduce(level, s0, code('353'));
    expect(bad.state).toBe(s0);
    expect(bad.events).toEqual([{ type: 'rejected', node: 'lock', reason: 'wrong' }]);
  });
  test('code with non-digits or of a different length is rejected as wrong', () => {
    for (const c of ['35a', '35', '3520', '', '352 ']) {
      const r = reduce(level, initialState(level), code(c));
      expect(r.events).toEqual([{ type: 'rejected', node: 'lock', reason: 'wrong' }]);
      expect(r.state.solved).toEqual([]);
    }
  });
  test('entering a code on a solved lock changes nothing', () => {
    const s = playOn([code('352')]);
    const r = reduce(level, s, code('352'));
    expect(r.state).toBe(s);
    expect(r.events).toEqual([]);
  });
  test('code on a node with unmet enabledWhen is rejected as disabled', () => {
    const r = reduce(level, initialState(level), code('111', 'gated'));
    expect(r.events).toEqual([{ type: 'rejected', node: 'gated', reason: 'disabled' }]);
    expect(r.state.solved).toEqual([]);
  });
  test('code on a node in another room is ignored', () => {
    const s = initialState(level);
    const r = reduce(level, s, code('000', 'faraway'));
    expect(r.state).toBe(s);
    expect(r.events).toEqual([]);
  });
});

describe('sequence', () => {
  test('sequence b,r,y,g solves and emits progress 1,2,3 then solved', () => {
    let s = initialState(level);
    const events: GameEvent[] = [];
    for (const part of ['b', 'r', 'y', 'g']) {
      const r = reduce(level, s, press(part));
      s = r.state;
      events.push(...r.events);
    }
    expect(events).toEqual([
      { type: 'sequenceProgress', node: 'books', count: 1 },
      { type: 'sequenceProgress', node: 'books', count: 2 },
      { type: 'sequenceProgress', node: 'books', count: 3 },
      { type: 'solved', node: 'books' },
      { type: 'given', node: 'books', item: 'k2' },
    ]);
    expect(s.solved).toEqual(['books']);
    expect(s.inventory).toEqual(['k2']);
    expect('books' in s.sequence).toBe(false);
  });
  test('correct press is appended to state.sequence', () => {
    const s = playOn([press('b'), press('r')]);
    expect(s.sequence).toEqual({ books: ['b', 'r'] });
  });
  test('press of a part outside parts is ignored', () => {
    const s = playOn([press('b')]);
    const r = reduce(level, s, press('z'));
    expect(r.state).toBe(s);
    expect(r.events).toEqual([]);
  });
  test('wrong press resets progress to zero and emits sequenceReset', () => {
    const s = playOn([press('b'), press('r')]);
    const r = reduce(level, s, press('g'));
    expect(r.state.sequence).toEqual({ books: [] });
    expect(r.state.solved).toEqual([]);
    expect(r.events).toEqual([{ type: 'sequenceReset', node: 'books' }]);
    const done = [press('b'), press('r'), press('g'), ...solveBooks].reduce(
      (st, a) => reduce(level, st, a).state,
      s,
    );
    expect(done.solved).toEqual(['books']);
    expect(done.inventory).toEqual(['k2']);
  });
  test('press on a solved sequence changes nothing', () => {
    const s = playOn(solveBooks);
    const r = reduce(level, s, press('b'));
    expect(r.state).toBe(s);
    expect(r.events).toEqual([]);
  });
});

describe('dial', () => {
  test('setDial 275 solves; 995 (=275 mod 720) solves; 270 is rejected; 277 is rejected', () => {
    const s0 = initialState(level);
    const ok = reduce(level, s0, dial(275));
    expect(ok.state.solved).toEqual(['clock']);
    expect(ok.state.inventory).toEqual(['k3']);
    expect(ok.events).toEqual([
      { type: 'solved', node: 'clock' },
      { type: 'given', node: 'clock', item: 'k3' },
    ]);
    expect(reduce(level, s0, dial(995)).events).toEqual([
      { type: 'solved', node: 'clock' },
      { type: 'given', node: 'clock', item: 'k3' },
    ]);
    for (const m of [270, 277]) {
      const r = reduce(level, s0, dial(m));
      expect(r.state).toBe(s0);
      expect(r.events).toEqual([{ type: 'rejected', node: 'clock', reason: 'wrong' }]);
    }
  });
  test('minutes are normalized modulo 720, including negatives', () => {
    expect(reduce(level, initialState(level), dial(-445)).state.solved).toEqual(['clock']);
  });
  test('value that is not a multiple of step is rejected as wrong', () => {
    const r = reduce(level, initialState(level), dial(276));
    expect(r.events).toEqual([{ type: 'rejected', node: 'clock', reason: 'wrong' }]);
    expect(r.state.solved).toEqual([]);
  });
  test('setDial on a solved clock changes nothing', () => {
    const s = playOn([dial(275)]);
    const r = reduce(level, s, dial(275));
    expect(r.state).toBe(s);
    expect(r.events).toEqual([]);
  });
});

describe('mechanism guards', () => {
  test('mechanism action on a node of another kind is ignored', () => {
    const s = initialState(level);
    for (const a of [code('352', 'books'), { type: 'press', node: 'clock', part: 'b' } as Action, { type: 'setDial', node: 'lock', minutes: 275 } as Action]) {
      const r = reduce(level, s, a);
      expect(r.state).toBe(s);
      expect(r.events).toEqual([]);
    }
  });
  test('mechanism action on an unknown node is ignored', () => {
    const s = initialState(level);
    const r = reduce(level, s, code('352', 'nope'));
    expect(r.state).toBe(s);
    expect(r.events).toEqual([]);
  });
  test('after escaped every mechanism action is ignored', () => {
    const s = { ...initialState(level), escaped: true };
    const r = reduce(level, s, code('352'));
    expect(r.state).toBe(s);
    expect(r.events).toEqual([]);
  });
  test('reduce does not mutate its input', () => {
    const s = playOn([press('b')]);
    const snapshot = JSON.parse(JSON.stringify(s));
    reduce(level, s, press('r'));
    reduce(level, s, press('g'));
    expect(s).toEqual(snapshot);
  });
});

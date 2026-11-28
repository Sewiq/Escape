import { describe, expect, test } from 'vitest';
import { initialState, reduce } from '../../src/engine/reduce';
import type { Action, LevelDef } from '../../src/engine/types';
import { tinyLevel, tinyLevelWithPebble } from './fixtures';

const playOn = (level: LevelDef, actions: Action[]) =>
  actions.reduce((s, a) => reduce(level, s, a).state, initialState(level));
const play = (actions: Action[]) => playOn(tinyLevel, actions);

const getKey: Action[] = [{ type: 'tap', node: 'coat' }, { type: 'select', item: 'key' }];
const openBox: Action[] = [...getKey, { type: 'tap', node: 'box' }];
const toRoomB: Action[] = [...openBox, { type: 'tap', node: 'door-ab' }];

describe('items, doors and conditions', () => {
  test('useItem without selection is rejected with needsItem', () => {
    const r = reduce(tinyLevel, play([{ type: 'tap', node: 'coat' }]), { type: 'tap', node: 'box' });
    expect(r.events).toEqual([{ type: 'rejected', node: 'box', reason: 'needsItem' }]);
  });
  test('correct item solves, consumes, gives effects and clears selection', () => {
    const s = play(getKey);
    const r = reduce(tinyLevel, s, { type: 'tap', node: 'box' });
    expect(r.state.inventory).toEqual(['gem']);
    expect(r.state.selected).toBeNull();
    expect(r.state.solved).toContain('box');
    expect(r.events).toEqual([
      { type: 'itemUsed', node: 'box', item: 'key', consumed: true },
      { type: 'solved', node: 'box' },
      { type: 'given', node: 'box', item: 'gem' },
    ]);
  });
  test('door with unmet enabledWhen is rejected as disabled', () => {
    const r = reduce(tinyLevel, initialState(tinyLevel), { type: 'tap', node: 'door-ab' });
    expect(r.events).toEqual([{ type: 'rejected', node: 'door-ab', reason: 'disabled' }]);
    expect(r.state.room).toBe('a');
  });
  test('wrong item on a keyed door is rejected and kept', () => {
    const s = playOn(tinyLevelWithPebble, [
      ...toRoomB,
      { type: 'tap', node: 'floor' },
      { type: 'select', item: 'pebble' },
    ]);
    const r = reduce(tinyLevelWithPebble, s, { type: 'tap', node: 'exit' });
    expect(r.events).toEqual([{ type: 'rejected', node: 'exit', reason: 'wrongItem' }]);
    expect(r.state.inventory).toEqual(['gem', 'pebble']);
    expect(r.state.selected).toBe('pebble');
  });
  test('keyed door with nothing selected is rejected as locked', () => {
    const r = reduce(tinyLevel, play(toRoomB), { type: 'tap', node: 'exit' });
    expect(r.events).toEqual([{ type: 'rejected', node: 'exit', reason: 'locked' }]);
    expect(r.state.solved).not.toContain('exit');
  });
  test('open door moves the player and emits moved', () => {
    const r = reduce(tinyLevel, play(openBox), { type: 'tap', node: 'door-ab' });
    expect(r.state.room).toBe('b');
    expect(r.events).toEqual([{ type: 'moved', room: 'b' }]);
    expect(r.state.solved).not.toContain('door-ab');
  });
  test('unlocking the EXIT door with its key escapes at once', () => {
    const s = play([...toRoomB, { type: 'select', item: 'gem' }]);
    const r = reduce(tinyLevel, s, { type: 'tap', node: 'exit' });
    expect(r.state.escaped).toBe(true);
    expect(r.state.solved).toContain('exit');
    expect(r.state.inventory).toEqual([]);
    expect(r.events).toEqual([
      { type: 'itemUsed', node: 'exit', item: 'gem', consumed: true },
      { type: 'solved', node: 'exit' },
      { type: 'escaped' },
    ]);
  });
  test('full tiny level escapes and then ignores further actions', () => {
    const s = play([...toRoomB, { type: 'select', item: 'gem' }, { type: 'tap', node: 'exit' }]);
    expect(s.escaped).toBe(true);
    expect(reduce(tinyLevel, s, { type: 'tap', node: 'exit' })).toEqual({ state: s, events: [] });
  });
  test('tapping a solved useItem node again changes nothing', () => {
    const s = play(openBox);
    expect(reduce(tinyLevel, s, { type: 'tap', node: 'box' })).toEqual({ state: s, events: [] });
  });

  describe('repeated taps and kept items', () => {
    test('repeated rejected taps keep returning the same rejection and state', () => {
      const s = play([{ type: 'tap', node: 'coat' }]);
      const r1 = reduce(tinyLevel, s, { type: 'tap', node: 'box' });
      const r2 = reduce(tinyLevel, r1.state, { type: 'tap', node: 'box' });
      expect(r2).toEqual(r1);
      expect(r2.state).toEqual(s);
      const d1 = reduce(tinyLevel, s, { type: 'tap', node: 'door-ab' });
      expect(reduce(tinyLevel, d1.state, { type: 'tap', node: 'door-ab' })).toEqual(d1);
    });
    test('repeated tap on an unlocked keyed door never re-consumes anything', () => {
      const s = play([...toRoomB, { type: 'select', item: 'gem' }]);
      const r1 = reduce(tinyLevel, s, { type: 'tap', node: 'exit' });
      expect(reduce(tinyLevel, r1.state, { type: 'tap', node: 'exit' }).events).toEqual([]);
    });
    test('wrong item keeps the item and leaves the node unsolved', () => {
      const s = playOn(tinyLevelWithPebble, [
        ...toRoomB,
        { type: 'tap', node: 'floor' },
        { type: 'select', item: 'pebble' },
      ]);
      const r = reduce(tinyLevelWithPebble, s, { type: 'tap', node: 'exit' });
      expect(r.state).toEqual(s);
      expect(r.state.solved).not.toContain('exit');
    });
    test('selected item on an already solved node is kept', () => {
      const keepKey: LevelDef = {
        ...tinyLevel,
        nodes: tinyLevel.nodes.map((n) =>
          n.id === 'box' && n.mechanism.kind === 'useItem'
            ? { ...n, mechanism: { ...n.mechanism, consume: false } }
            : n,
        ),
      };
      const s = playOn(keepKey, [...openBox]);
      expect(s.inventory).toEqual(['key', 'gem']);
      const sel = reduce(keepKey, s, { type: 'select', item: 'key' }).state;
      const r = reduce(keepKey, sel, { type: 'tap', node: 'box' });
      expect(r).toEqual({ state: sel, events: [] });
      expect(r.state.selected).toBe('key');
    });
  });

  describe('select', () => {
    test('select null with nothing selected is a no-op', () => {
      const s = initialState(tinyLevel);
      expect(reduce(tinyLevel, s, { type: 'select', item: null })).toEqual({ state: s, events: [] });
    });
    test('select null deselects with an event', () => {
      const s = play(getKey);
      const r = reduce(tinyLevel, s, { type: 'select', item: null });
      expect(r.state.selected).toBeNull();
      expect(r.events).toEqual([{ type: 'selected', item: null }]);
    });
    test('selecting the already selected item stays selected with no events', () => {
      const s = play(getKey);
      expect(reduce(tinyLevel, s, { type: 'select', item: 'key' })).toEqual({ state: s, events: [] });
    });
  });
});

describe('keyed door between rooms', () => {
  const keyedLevel: LevelDef = {
    ...tinyLevel,
    nodes: tinyLevel.nodes.map((n) =>
      n.id === 'door-ab' ? { ...n, enabledWhen: undefined, mechanism: { kind: 'door', to: 'b', key: 'gem' } } : n,
    ),
    items: tinyLevel.items,
  };
  test('unlocking a keyed non-EXIT door only unlocks it; a second tap moves through', () => {
    const withGem = playOn(keyedLevel, [
      ...openBox,
      { type: 'select', item: 'gem' },
    ]);
    const r1 = reduce(keyedLevel, withGem, { type: 'tap', node: 'door-ab' });
    expect(r1.state.room).toBe('a');
    expect(r1.state.solved).toContain('door-ab');
    expect(r1.state.escaped).toBe(false);
    expect(r1.events).toEqual([
      { type: 'itemUsed', node: 'door-ab', item: 'gem', consumed: true },
      { type: 'solved', node: 'door-ab' },
    ]);
    const r2 = reduce(keyedLevel, r1.state, { type: 'tap', node: 'door-ab' });
    expect(r2.state.room).toBe('b');
    expect(r2.events).toEqual([{ type: 'moved', room: 'b' }]);
  });
});

import { describe, expect, test } from 'vitest';
import { initialState, reduce } from '../../src/engine/reduce';
import { tinyLevel } from './fixtures';

describe('take and select', () => {
  test('initialState starts in startRoom with empty inventory', () => {
    const s = initialState(tinyLevel);
    expect(s).toMatchObject({ room: 'a', inventory: [], selected: null, solved: [], escaped: false, hintsUsed: 0 });
  });
  test('tap on take node gives the item once', () => {
    const r1 = reduce(tinyLevel, initialState(tinyLevel), { type: 'tap', node: 'coat' });
    expect(r1.state.inventory).toEqual(['key']);
    expect(r1.events).toEqual([{ type: 'taken', node: 'coat', item: 'key' }]);
    const r2 = reduce(tinyLevel, r1.state, { type: 'tap', node: 'coat' });
    expect(r2.state).toEqual(r1.state);
    expect(r2.events).toEqual([]);
  });
  test('select works only for items in inventory', () => {
    const s0 = initialState(tinyLevel);
    expect(reduce(tinyLevel, s0, { type: 'select', item: 'key' }).state.selected).toBeNull();
    const s1 = reduce(tinyLevel, s0, { type: 'tap', node: 'coat' }).state;
    const r = reduce(tinyLevel, s1, { type: 'select', item: 'key' });
    expect(r.state.selected).toBe('key');
    expect(r.events).toEqual([{ type: 'selected', item: 'key' }]);
  });
  test('reduce does not mutate its input', () => {
    const s0 = Object.freeze(initialState(tinyLevel));
    expect(() => reduce(tinyLevel, s0, { type: 'tap', node: 'coat' })).not.toThrow();
  });
  test('unknown node or node in another room is ignored', () => {
    const s0 = initialState(tinyLevel);
    expect(reduce(tinyLevel, s0, { type: 'tap', node: 'nope' })).toEqual({ state: s0, events: [] });
    expect(reduce(tinyLevel, s0, { type: 'tap', node: 'exit' })).toEqual({ state: s0, events: [] });
  });
});

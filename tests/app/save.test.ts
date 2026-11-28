import { describe, expect, it } from 'vitest';
import { initialState } from '../../src/engine/reduce';
import { SAVE_VERSION, clearSave, loadSave, writeSave, type StorageLike } from '../../src/app/save';
import { watchmaker } from '../../src/levels/watchmaker';

function memory(): StorageLike & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => void data.set(k, v),
    removeItem: (k) => void data.delete(k),
  };
}

const good = () => ({ version: SAVE_VERSION, state: initialState(watchmaker), elapsedMs: 1234 });
const KEY = `escape.save.${watchmaker.id}`;

describe('save', () => {
  it('round-trips', () => {
    const s = memory();
    writeSave(s, good());
    expect(loadSave(s, watchmaker)).toEqual(good());
  });
  it('rejects wrong version', () => {
    const s = memory();
    s.setItem(KEY, JSON.stringify({ ...good(), version: 99 }));
    expect(loadSave(s, watchmaker)).toBeNull();
  });
  it('rejects garbage JSON', () => {
    const s = memory();
    s.setItem(KEY, '{nope');
    expect(loadSave(s, watchmaker)).toBeNull();
  });
  it('rejects a missing state field', () => {
    const s = memory();
    const g = good();
    const { solved: _solved, ...rest } = g.state;
    s.setItem(KEY, JSON.stringify({ ...g, state: rest }));
    expect(loadSave(s, watchmaker)).toBeNull();
  });
  it('rejects a save for another level', () => {
    const s = memory();
    s.setItem(KEY, JSON.stringify({ ...good(), state: { ...good().state, levelId: 'other' } }));
    expect(loadSave(s, watchmaker)).toBeNull();
  });
  describe('rejects a save inconsistent with the level', () => {
    const cases: [string, Record<string, unknown>][] = [
      ['room that is not a level room', { room: 'attic' }],
      ['inventory id that is not a level item', { inventory: ['small-key', 'crowbar'] }],
      ['inventory id that is not a string', { inventory: [3] }],
      ['solved id that is not a level node', { solved: ['coat', 'trapdoor'] }],
      ['selected item not in the inventory', { inventory: [], selected: 'small-key' }],
      ['selected item that is not a string', { selected: 5 }],
      ['sequence for a node that is not a sequence', { sequence: { coat: [] } }],
      ['sequence for an unknown node', { sequence: { trapdoor: [] } }],
      ['sequence value that is not an array', { sequence: { bookshelf: 'blue' } }],
      ['sequence value with a foreign part', { sequence: { bookshelf: ['blue', 'purple'] } }],
      ['hintLevel above 3', { hintLevel: { coat: 4 } }],
      ['hintLevel below 0', { hintLevel: { coat: -1 } }],
      ['hintLevel that is not an integer', { hintLevel: { coat: 1.5 } }],
      ['hintLevel that is not a number', { hintLevel: { coat: '2' } }],
    ];
    for (const [name, patch] of cases) {
      it(name, () => {
        const s = memory();
        s.setItem(KEY, JSON.stringify({ ...good(), state: { ...good().state, ...patch } }));
        expect(loadSave(s, watchmaker)).toBeNull();
      });
    }
    it('accepts a consistent mid-game save', () => {
      const s = memory();
      const state = {
        ...good().state,
        room: 'study',
        inventory: ['clock-hand'],
        selected: 'clock-hand',
        solved: ['coat', 'dresser', 'study-lock'],
        sequence: { bookshelf: ['blue', 'red'] },
        hintLevel: { coat: 3, bookshelf: 0 },
      };
      s.setItem(KEY, JSON.stringify({ ...good(), state }));
      expect(loadSave(s, watchmaker)?.state).toEqual(state);
    });
  });
  it('handles null storage', () => {
    expect(loadSave(null, watchmaker)).toBeNull();
    expect(() => writeSave(null, good())).not.toThrow();
    expect(() => clearSave(null, watchmaker.id)).not.toThrow();
  });
  it('swallows throwing storage', () => {
    const bad: StorageLike = {
      getItem: () => { throw new Error('x'); },
      setItem: () => { throw new Error('x'); },
      removeItem: () => { throw new Error('x'); },
    };
    expect(() => writeSave(bad, good())).not.toThrow();
    expect(() => clearSave(bad, watchmaker.id)).not.toThrow();
    expect(loadSave(bad, watchmaker)).toBeNull();
  });
  it('clearSave removes the entry', () => {
    const s = memory();
    writeSave(s, good());
    clearSave(s, watchmaker.id);
    expect(s.data.size).toBe(0);
  });
});

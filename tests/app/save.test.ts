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

  describe('rejects a save that does not fit the level', () => {
    const withState = (patch: Record<string, unknown>) => ({ ...good(), state: { ...good().state, ...patch } });
    const cases: [string, Record<string, unknown>][] = [
      ['unknown room', { room: 'attic' }],
      ['unknown item in inventory', { inventory: ['small-key', 'crowbar'] }],
      ['non-string in inventory', { inventory: [7] }],
      ['unknown node in solved', { solved: ['coat', 'trapdoor'] }],
      ['selected item not in inventory', { inventory: ['small-key'], selected: 'gear' }],
      ['sequence for an unknown node', { sequence: { trapdoor: [] } }],
      ['sequence for a non-sequence node', { sequence: { coat: [] } }],
      ['sequence that is not an array', { sequence: { 'machine-levers': 'c' } }],
      ['sequence with a foreign part', { sequence: { 'machine-levers': ['c', 'red'] } }],
      ['hint level above 3', { hintLevel: { coat: 4 } }],
      ['hint level below 0', { hintLevel: { coat: -1 } }],
      ['fractional hint level', { hintLevel: { coat: 1.5 } }],
      ['hint level for an unknown node', { hintLevel: { trapdoor: 1 } }],
    ];
    for (const [name, patch] of cases) {
      it(name, () => {
        const s = memory();
        s.setItem(KEY, JSON.stringify(withState(patch)));
        expect(loadSave(s, watchmaker)).toBeNull();
      });
    }
    it('accepts a consistent mid-game save', () => {
      const s = memory();
      const save = withState({
        room: 'workshop', inventory: ['gear', 'clock-hand'], selected: 'gear', solved: ['coat', 'bookshelf'],
        sequence: { 'machine-levers': ['c', 'a'] }, hintLevel: { coat: 3, bookshelf: 0 },
      });
      s.setItem(KEY, JSON.stringify(save));
      expect(loadSave(s, watchmaker)).toEqual(save);
    });
  });
});

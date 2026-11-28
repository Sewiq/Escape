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
    expect(loadSave(s, watchmaker.id)).toEqual(good());
  });
  it('rejects wrong version', () => {
    const s = memory();
    s.setItem(KEY, JSON.stringify({ ...good(), version: 99 }));
    expect(loadSave(s, watchmaker.id)).toBeNull();
  });
  it('rejects garbage JSON', () => {
    const s = memory();
    s.setItem(KEY, '{nope');
    expect(loadSave(s, watchmaker.id)).toBeNull();
  });
  it('rejects a missing state field', () => {
    const s = memory();
    const g = good();
    const { solved: _solved, ...rest } = g.state;
    s.setItem(KEY, JSON.stringify({ ...g, state: rest }));
    expect(loadSave(s, watchmaker.id)).toBeNull();
  });
  it('rejects a save for another level', () => {
    const s = memory();
    s.setItem(KEY, JSON.stringify({ ...good(), state: { ...good().state, levelId: 'other' } }));
    expect(loadSave(s, watchmaker.id)).toBeNull();
  });
  it('handles null storage', () => {
    expect(loadSave(null, watchmaker.id)).toBeNull();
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
    expect(loadSave(bad, watchmaker.id)).toBeNull();
  });
  it('clearSave removes the entry', () => {
    const s = memory();
    writeSave(s, good());
    clearSave(s, watchmaker.id);
    expect(s.data.size).toBe(0);
  });
});

import { describe, expect, it } from 'vitest';
import { createGame } from '../../src/app/game';
import { loadSave, type StorageLike } from '../../src/app/save';
import { initialState } from '../../src/engine/reduce';
import { watchmaker } from '../../src/levels/watchmaker';
import type { GameEvent } from '../../src/engine/types';

function memory(): StorageLike & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => void data.set(k, v),
    removeItem: (k) => void data.delete(k),
  };
}

function setup(storage: StorageLike | null = memory(), resume = false) {
  const clock = { t: 1000 };
  const game = createGame(watchmaker, { storage, now: () => clock.t, resume });
  return { clock, game, storage };
}

const firstTap = watchmaker.solution.find((a) => a.type === 'tap')!;

describe('game session', () => {
  it('notifies subscribers only when events were produced', () => {
    const { game } = setup();
    const calls: GameEvent[][] = [];
    const off = game.subscribe((e) => calls.push(e));
    game.dispatch({ type: 'tap', node: 'does-not-exist' });
    expect(calls).toHaveLength(0);
    game.dispatch(firstTap);
    expect(calls).toHaveLength(1);
    off();
    game.dispatch({ type: 'select', item: null });
    game.dispatch({ type: 'hint' });
    expect(calls).toHaveLength(1);
  });

  it('saves after an action and resumes with the same state and time', () => {
    const { game, clock, storage } = setup();
    clock.t += 7000;
    game.dispatch({ type: 'tap', node: 'coat' });
    expect(loadSave(storage, watchmaker.id)!.state.inventory).toContain('small-key');
    const clock2 = { t: 50000 };
    const g2 = createGame(watchmaker, { storage, now: () => clock2.t, resume: true });
    expect(g2.getState()).toEqual(game.getState());
    expect(g2.getElapsedMs()).toBe(7000);
    clock2.t += 500;
    expect(g2.getElapsedMs()).toBe(7500);
  });

  it('ignores the save when resume is false', () => {
    const { game, storage } = setup();
    game.dispatch({ type: 'tap', node: 'coat' });
    const fresh = createGame(watchmaker, { storage, now: () => 0, resume: false });
    expect(fresh.getState()).toEqual(initialState(watchmaker));
  });

  it('survives corrupt or unavailable storage on resume', () => {
    const s = memory();
    s.setItem(`escape.save.${watchmaker.id}`, '###');
    const g = createGame(watchmaker, { storage: s, now: () => 0, resume: true });
    expect(g.getState()).toEqual(initialState(watchmaker));
    const bad: StorageLike = {
      getItem: () => { throw new Error('x'); },
      setItem: () => { throw new Error('x'); },
      removeItem: () => { throw new Error('x'); },
    };
    const g2 = createGame(watchmaker, { storage: bad, now: () => 0, resume: true });
    expect(g2.getState()).toEqual(initialState(watchmaker));
    expect(() => g2.dispatch(firstTap)).not.toThrow();
    expect(() => g2.pause()).not.toThrow();
  });

  it('does not count time while paused', () => {
    const { game, clock } = setup();
    clock.t += 3000;
    game.pause();
    clock.t += 10000;
    expect(game.getElapsedMs()).toBe(3000);
    game.resume();
    clock.t += 5000;
    expect(game.getElapsedMs()).toBe(8000);
  });

  it('pause persists elapsed time', () => {
    const { game, clock, storage } = setup();
    clock.t += 4000;
    game.pause();
    expect(loadSave(storage, watchmaker.id)!.elapsedMs).toBe(4000);
  });

  it('clears the save and stops the clock on escape', () => {
    const { game, clock, storage } = setup();
    for (const a of watchmaker.solution) {
      clock.t += 100;
      game.dispatch(a);
    }
    expect(game.getState().escaped).toBe(true);
    expect((storage as ReturnType<typeof memory>).data.size).toBe(0);
    const t = game.getElapsedMs();
    clock.t += 9999;
    expect(game.getElapsedMs()).toBe(t);
    game.pause();
    game.resume();
    clock.t += 9999;
    expect(game.getElapsedMs()).toBe(t);
    expect((storage as ReturnType<typeof memory>).data.size).toBe(0);
  });

  it('restart resets state and time', () => {
    const { game, clock } = setup();
    clock.t += 2000;
    game.dispatch(firstTap);
    game.restart();
    expect(game.getState()).toEqual(initialState(watchmaker));
    expect(game.getElapsedMs()).toBe(0);
    clock.t += 1500;
    expect(game.getElapsedMs()).toBe(1500);
  });

  it('plays the whole solution without storage', () => {
    const { game } = setup(null);
    for (const a of watchmaker.solution) game.dispatch(a);
    expect(game.getState().escaped).toBe(true);
  });
});

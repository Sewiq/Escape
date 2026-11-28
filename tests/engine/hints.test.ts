import { describe, expect, test } from 'vitest';
import { activeHintNode } from '../../src/engine/hints';
import { initialState, reduce } from '../../src/engine/reduce';
import type { Action, GameState } from '../../src/engine/types';
import { tinyLevel } from './fixtures';

const run = (state: GameState, actions: Action[]) =>
  actions.reduce((s, a) => reduce(tinyLevel, s, a).state, state);
const hint: Action = { type: 'hint' };

describe('hints', () => {
  test('activeHintNode is the first unsolved hint entry', () => {
    const s0 = initialState(tinyLevel);
    expect(activeHintNode(tinyLevel, s0)).toBe('coat');
    expect(activeHintNode(tinyLevel, run(s0, [{ type: 'tap', node: 'coat' }]))).toBe('box');
  });

  test('three levels in order, then the third repeats without cost', () => {
    let s = initialState(tinyLevel);
    const texts = [];
    for (let i = 0; i < 4; i++) {
      const r = reduce(tinyLevel, s, hint);
      s = r.state;
      texts.push(r.events);
    }
    expect(texts[0]).toEqual([{ type: 'hint', node: 'coat', level: 1, text: 'hint.coat.1' }]);
    expect(texts[1]).toEqual([{ type: 'hint', node: 'coat', level: 2, text: 'hint.coat.2' }]);
    expect(texts[2]).toEqual([{ type: 'hint', node: 'coat', level: 3, text: 'hint.coat.3' }]);
    expect(texts[3]).toEqual(texts[2]);
    expect(s.hintsUsed).toBe(3);
    expect(s.hintLevel).toEqual({ coat: 3 });
  });

  test('moves on to the next node once the current one is solved', () => {
    const s = run(initialState(tinyLevel), [hint, { type: 'tap', node: 'coat' }]);
    const r = reduce(tinyLevel, s, hint);
    expect(r.events).toEqual([{ type: 'hint', node: 'box', level: 1, text: 'hint.box.1' }]);
    expect(r.state.hintsUsed).toBe(2);
  });

  test('returns [] and no change when everything is solved', () => {
    const s = run(initialState(tinyLevel), [
      { type: 'tap', node: 'coat' },
      { type: 'select', item: 'key' },
      { type: 'tap', node: 'box' },
      { type: 'tap', node: 'door-ab' },
      { type: 'select', item: 'gem' },
      { type: 'tap', node: 'exit' },
    ]);
    // exit door solved by unlocking; escaped state is also a no-op
    expect(activeHintNode(tinyLevel, s)).toBeNull();
    expect(reduce(tinyLevel, s, hint)).toEqual({ state: s, events: [] });
  });

  test('does not mutate its input', () => {
    const s0 = Object.freeze(initialState(tinyLevel));
    expect(() => reduce(tinyLevel, s0, hint)).not.toThrow();
  });
});

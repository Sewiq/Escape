import { initialState, reduce } from '../engine/reduce';
import type { Action, GameEvent, GameState, LevelDef } from '../engine/types';
import { SAVE_VERSION, clearSave, loadSave, writeSave, type StorageLike } from './save';

export interface Game {
  readonly level: LevelDef;
  getState(): GameState;
  getElapsedMs(): number;
  dispatch(action: Action): GameEvent[];
  subscribe(fn: (events: GameEvent[], state: GameState) => void): () => void;
  pause(): void;
  resume(): void;
  restart(): void;
}

export function createGame(
  level: LevelDef,
  opts: { storage: StorageLike | null; now: () => number; resume: boolean },
): Game {
  const { storage, now } = opts;
  const saved = opts.resume ? loadSave(storage, level.id) : null;

  let state: GameState = saved ? saved.state : initialState(level);
  let accumulated = saved ? saved.elapsedMs : 0;
  let runningSince: number | null = state.escaped ? null : now();
  const listeners = new Set<(events: GameEvent[], state: GameState) => void>();

  const getElapsedMs = (): number =>
    accumulated + (runningSince === null ? 0 : now() - runningSince);

  const stopClock = (): void => {
    if (runningSince !== null) {
      accumulated += now() - runningSince;
      runningSince = null;
    }
  };

  const save = (): void =>
    writeSave(storage, { version: SAVE_VERSION, state, elapsedMs: getElapsedMs() });

  return {
    level,
    getState: () => state,
    getElapsedMs,
    dispatch(action) {
      const result = reduce(level, state, action);
      state = result.state;
      if (result.events.length === 0) return result.events;
      if (state.escaped) {
        stopClock();
        clearSave(storage, level.id);
      } else {
        save();
      }
      for (const fn of [...listeners]) fn(result.events, state);
      return result.events;
    },
    subscribe(fn) {
      listeners.add(fn);
      return () => {
        listeners.delete(fn);
      };
    },
    pause() {
      if (runningSince === null) return;
      stopClock();
      if (!state.escaped) save();
    },
    resume() {
      if (runningSince !== null || state.escaped) return;
      runningSince = now();
    },
    restart() {
      state = initialState(level);
      accumulated = 0;
      runningSince = now();
      clearSave(storage, level.id);
    },
  };
}

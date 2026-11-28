import type { GameState, Id } from '../engine/types';

export const SAVE_VERSION = 1;

export interface SavedGame {
  version: number;
  state: GameState;
  elapsedMs: number;
}

export interface StorageLike {
  getItem(k: string): string | null;
  setItem(k: string, v: string): void;
  removeItem(k: string): void;
}

const keyFor = (levelId: Id): string => `escape.save.${levelId}`;

const isArr = (v: unknown): v is unknown[] => Array.isArray(v);
const isObj = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

function validState(s: unknown, levelId: Id): s is GameState {
  if (!isObj(s)) return false;
  return (
    s.levelId === levelId &&
    typeof s.room === 'string' &&
    isArr(s.inventory) &&
    (s.selected === null || typeof s.selected === 'string') &&
    isArr(s.solved) &&
    isObj(s.sequence) &&
    isObj(s.hintLevel) &&
    typeof s.hintsUsed === 'number' &&
    typeof s.escaped === 'boolean'
  );
}

export function loadSave(storage: StorageLike | null, levelId: Id): SavedGame | null {
  if (!storage) return null;
  try {
    const raw = storage.getItem(keyFor(levelId));
    if (raw === null) return null;
    const data: unknown = JSON.parse(raw);
    if (!isObj(data)) return null;
    if (data.version !== SAVE_VERSION) return null;
    if (typeof data.elapsedMs !== 'number' || !Number.isFinite(data.elapsedMs)) return null;
    if (!validState(data.state, levelId)) return null;
    return { version: SAVE_VERSION, state: data.state, elapsedMs: data.elapsedMs };
  } catch {
    return null;
  }
}

export function writeSave(storage: StorageLike | null, save: SavedGame): void {
  if (!storage) return;
  try {
    storage.setItem(keyFor(save.state.levelId), JSON.stringify(save));
  } catch {
    // storage full or blocked: the game continues without saving
  }
}

export function clearSave(storage: StorageLike | null, levelId: Id): void {
  if (!storage) return;
  try {
    storage.removeItem(keyFor(levelId));
  } catch {
    // ignore
  }
}

export function safeStorage(): StorageLike | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

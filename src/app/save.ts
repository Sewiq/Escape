import type { GameState, Id, LevelDef } from '../engine/types';

// Bump when the level's room, item, node or part ids change: older saves are then dropped
// instead of being checked against ids they were never written for.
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

const isStrArr = (v: unknown): v is string[] => isArr(v) && v.every((x) => typeof x === 'string');

/** Shape check plus consistency with the level: every id the state names must exist there. */
function validState(s: unknown, level: LevelDef): s is GameState {
  if (!isObj(s)) return false;
  if (
    !(
      s.levelId === level.id &&
      typeof s.room === 'string' &&
      isStrArr(s.inventory) &&
      (s.selected === null || typeof s.selected === 'string') &&
      isStrArr(s.solved) &&
      isObj(s.sequence) &&
      isObj(s.hintLevel) &&
      typeof s.hintsUsed === 'number' &&
      typeof s.escaped === 'boolean'
    )
  ) {
    return false;
  }
  const { room, inventory, selected, solved, sequence, hintLevel } = s;
  if (!level.rooms.some((r) => r.id === room)) return false;
  if (!inventory.every((id) => level.items.some((i) => i.id === id))) return false;
  if (!solved.every((id) => level.nodes.some((n) => n.id === id))) return false;
  if (selected !== null && !inventory.includes(selected)) return false;
  for (const [nodeId, value] of Object.entries(sequence)) {
    const node = level.nodes.find((n) => n.id === nodeId);
    if (!node || node.mechanism.kind !== 'sequence' || !isStrArr(value)) return false;
    const parts = node.mechanism.parts;
    if (!value.every((p) => parts.includes(p))) return false;
  }
  for (const value of Object.values(hintLevel)) {
    if (typeof value !== 'number' || !Number.isInteger(value) || value < 0 || value > 3) return false;
  }
  return true;
}

export function loadSave(storage: StorageLike | null, level: LevelDef): SavedGame | null {
  if (!storage) return null;
  try {
    const raw = storage.getItem(keyFor(level.id));
    if (raw === null) return null;
    const data: unknown = JSON.parse(raw);
    if (!isObj(data)) return null;
    if (data.version !== SAVE_VERSION) return null;
    if (typeof data.elapsedMs !== 'number' || !Number.isFinite(data.elapsedMs)) return null;
    if (!validState(data.state, level)) return null;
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

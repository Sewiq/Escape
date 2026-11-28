import type { GameState, Id, LevelDef } from '../engine/types';

// Bump whenever the level ids (rooms, items, nodes, parts) change, so old saves are dropped.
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

function validState(s: unknown, level: LevelDef): s is GameState {
  if (!isObj(s)) return false;
  if (
    s.levelId !== level.id ||
    typeof s.room !== 'string' ||
    !isStrArr(s.inventory) ||
    !(s.selected === null || typeof s.selected === 'string') ||
    !isStrArr(s.solved) ||
    !isObj(s.sequence) ||
    !isObj(s.hintLevel) ||
    typeof s.hintsUsed !== 'number' ||
    typeof s.escaped !== 'boolean'
  ) return false;
  // The ids must belong to this level: a stale or edited save must not reach the scene.
  const items = new Set(level.items.map((i) => i.id));
  const nodes = new Map(level.nodes.map((n) => [n.id, n]));
  const inventory = s.inventory;
  if (!level.rooms.some((r) => r.id === s.room)) return false;
  if (!inventory.every((id) => items.has(id))) return false;
  if (!s.solved.every((id) => nodes.has(id))) return false;
  if (s.selected !== null && !inventory.includes(s.selected)) return false;
  for (const [id, progress] of Object.entries(s.sequence)) {
    const m = nodes.get(id)?.mechanism;
    if (m?.kind !== 'sequence' || !isStrArr(progress) || !progress.every((p) => m.parts.includes(p))) return false;
  }
  for (const [id, lvl] of Object.entries(s.hintLevel)) {
    if (!nodes.has(id) || !Number.isInteger(lvl) || (lvl as number) < 0 || (lvl as number) > 3) return false;
  }
  return true;
}

/** The saved game for this level, or null when there is none or it does not fit the level. */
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

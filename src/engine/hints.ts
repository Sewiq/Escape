import type { GameState, Id, LevelDef } from './types';

// First hint entry (in level order) whose node is not yet solved. Ignores enabledWhen.
export function activeHintNode(level: LevelDef, state: GameState): Id | null {
  return level.hints.find((h) => !state.solved.includes(h.node))?.node ?? null;
}

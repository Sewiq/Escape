import type { Action, GameEvent, GameState, LevelDef, Result } from './types';

export function initialState(level: LevelDef): GameState {
  return {
    levelId: level.id,
    room: level.startRoom,
    inventory: [],
    selected: null,
    solved: [],
    sequence: {},
    hintLevel: {},
    hintsUsed: 0,
    escaped: false,
  };
}

export function reduce(level: LevelDef, state: GameState, action: Action): Result {
  const unchanged: Result = { state, events: [] };
  if (state.escaped) return unchanged;

  switch (action.type) {
    case 'select': {
      if (action.item !== null && !state.inventory.includes(action.item)) return unchanged;
      const selected = state.selected === action.item ? null : action.item;
      return {
        state: { ...state, selected },
        events: [{ type: 'selected', item: selected }],
      };
    }
    case 'tap': {
      const node = level.nodes.find((n) => n.id === action.node);
      if (!node || node.room !== state.room) return unchanged;
      if (!(node.enabledWhen ?? []).every((id) => state.solved.includes(id))) {
        return { state, events: [{ type: 'rejected', node: node.id, reason: 'disabled' }] };
      }
      const m = node.mechanism;
      if (m.kind === 'take') {
        if (state.solved.includes(node.id)) return unchanged;
        const events: GameEvent[] = [{ type: 'taken', node: node.id, item: m.item }];
        return {
          state: {
            ...state,
            inventory: [...state.inventory, m.item],
            solved: [...state.solved, node.id],
          },
          events,
        };
      }
      return unchanged;
    }
    default:
      return unchanged;
  }
}

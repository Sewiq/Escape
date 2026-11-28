import type { Action, Effect, GameEvent, GameState, Id, LevelDef, RejectReason, Result } from './types';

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
      if (state.selected === action.item) return unchanged;
      return {
        state: { ...state, selected: action.item },
        events: [{ type: 'selected', item: action.item }],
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
      if (m.kind === 'useItem') {
        if (state.solved.includes(node.id)) return unchanged;
        const rejected = checkItem(state, node.id, m.item, 'needsItem');
        if (rejected) return rejected;
        return applyItem(state, node.id, m.item, m.consume, m.effects);
      }
      if (m.kind === 'door') {
        const open = m.key === undefined || state.solved.includes(node.id);
        if (!open) {
          const rejected = checkItem(state, node.id, m.key!, 'locked');
          if (rejected) return rejected;
          const used = applyItem(state, node.id, m.key!, true, []);
          if (m.to !== 'EXIT') return used;
          return {
            state: { ...used.state, escaped: true },
            events: [...used.events, { type: 'escaped' }],
          };
        }
        if (m.to === 'EXIT') {
          return { state: { ...state, escaped: true }, events: [{ type: 'escaped' }] };
        }
        return { state: { ...state, room: m.to }, events: [{ type: 'moved', room: m.to }] };
      }
      return unchanged;
    }
    default:
      return unchanged;
  }
}

function checkItem(state: GameState, node: Id, item: Id, noneReason: RejectReason): Result | null {
  if (state.selected === item) return null;
  const reason = state.selected === null ? noneReason : 'wrongItem';
  return { state, events: [{ type: 'rejected', node, reason }] };
}

function applyItem(
  state: GameState,
  node: Id,
  item: Id,
  consume: boolean,
  effects: Effect[],
): Result {
  const events: GameEvent[] = [
    { type: 'itemUsed', node, item, consumed: consume },
    { type: 'solved', node },
  ];
  let inventory = consume ? state.inventory.filter((i) => i !== item) : state.inventory;
  for (const e of effects) {
    inventory = [...inventory, e.item];
    events.push({ type: 'given', node, item: e.item });
  }
  return {
    state: { ...state, inventory, selected: null, solved: [...state.solved, node] },
    events,
  };
}

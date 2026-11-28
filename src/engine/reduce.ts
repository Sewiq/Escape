import { activeHintNode } from './hints';
import type { Action, Effect, GameEvent, GameState, Id, LevelDef, NodeDef, RejectReason, Result } from './types';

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
    case 'enterCode':
      return enterCode(level, state, action.node, action.code);
    case 'press':
      return press(level, state, action.node, action.part);
    case 'setDial':
      return setDial(level, state, action.node, action.minutes);
    case 'hint':
      return hint(level, state);
    default:
      return unchanged;
  }
}

function hint(level: LevelDef, state: GameState): Result {
  const node = activeHintNode(level, state);
  if (node === null) return { state, events: [] };
  const entry = level.hints.find((h) => h.node === node)!;
  const current = state.hintLevel[node] ?? 0;
  const next = Math.min(current + 1, 3) as 1 | 2 | 3;
  const event: GameEvent = { type: 'hint', node, level: next, text: entry.texts[next - 1]! };
  if (current >= 3) return { state, events: [event] };
  return {
    state: { ...state, hintLevel: { ...state.hintLevel, [node]: next }, hintsUsed: state.hintsUsed + 1 },
    events: [event],
  };
}

type Lookup = { node: NodeDef } | { result: Result };

// Shared guards for mechanism actions: known node in the current room, enabled, not yet solved.
function lookup(level: LevelDef, state: GameState, id: Id): Lookup {
  const node = level.nodes.find((n) => n.id === id);
  if (!node || node.room !== state.room) return { result: { state, events: [] } };
  if (!(node.enabledWhen ?? []).every((n) => state.solved.includes(n))) {
    return { result: { state, events: [{ type: 'rejected', node: node.id, reason: 'disabled' }] } };
  }
  if (state.solved.includes(node.id)) return { result: { state, events: [] } };
  return { node };
}

function rejectWrong(state: GameState, node: Id): Result {
  return { state, events: [{ type: 'rejected', node, reason: 'wrong' }] };
}

function solve(state: GameState, node: Id, effects: Effect[]): Result {
  const events: GameEvent[] = [{ type: 'solved', node }];
  let inventory = state.inventory;
  for (const e of effects) {
    inventory = [...inventory, e.item];
    events.push({ type: 'given', node, item: e.item });
  }
  return { state: { ...state, inventory, solved: [...state.solved, node] }, events };
}

function enterCode(level: LevelDef, state: GameState, id: Id, code: string): Result {
  const found = lookup(level, state, id);
  if ('result' in found) return found.result;
  const m = found.node.mechanism;
  if (m.kind !== 'code') return { state, events: [] };
  return code === m.code ? solve(state, id, m.effects) : rejectWrong(state, id);
}

function press(level: LevelDef, state: GameState, id: Id, part: Id): Result {
  const found = lookup(level, state, id);
  if ('result' in found) return found.result;
  const m = found.node.mechanism;
  if (m.kind !== 'sequence' || !m.parts.includes(part)) return { state, events: [] };
  const so_far = state.sequence[id] ?? [];
  if (m.order[so_far.length] !== part) {
    return {
      state: { ...state, sequence: { ...state.sequence, [id]: [] } },
      events: [{ type: 'sequenceReset', node: id }],
    };
  }
  const next = [...so_far, part];
  if (next.length < m.order.length) {
    return {
      state: { ...state, sequence: { ...state.sequence, [id]: next } },
      events: [{ type: 'sequenceProgress', node: id, count: next.length }],
    };
  }
  const { [id]: _done, ...sequence } = state.sequence;
  return solve({ ...state, sequence }, id, m.effects);
}

function setDial(level: LevelDef, state: GameState, id: Id, minutes: number): Result {
  const found = lookup(level, state, id);
  if ('result' in found) return found.result;
  const m = found.node.mechanism;
  if (m.kind !== 'dial') return { state, events: [] };
  if (!Number.isInteger(minutes) || minutes % m.step !== 0) return rejectWrong(state, id);
  const normalized = ((minutes % 720) + 720) % 720;
  return normalized === m.target ? solve(state, id, m.effects) : rejectWrong(state, id);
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

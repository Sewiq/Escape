import { initialState, reduce } from './reduce';
import type { GameEvent, GameState, Id, LevelDef } from './types';

export function playSolution(level: LevelDef): { state: GameState; rejected: GameEvent[] } {
  let state = initialState(level);
  const rejected: GameEvent[] = [];
  for (const action of level.solution) {
    const result = reduce(level, state, action);
    state = result.state;
    rejected.push(...result.events.filter((e) => e.type === 'rejected'));
  }
  return { state, rejected };
}

function duplicates(ids: Id[]): Id[] {
  return ids.filter((id, i) => ids.indexOf(id) !== i).filter((id, i, a) => a.indexOf(id) === i);
}

function structuralErrors(level: LevelDef): string[] {
  const errors: string[] = [];
  const roomIds = level.rooms.map((r) => r.id);
  const itemIds = level.items.map((i) => i.id);
  const nodeIds = level.nodes.map((n) => n.id);

  for (const id of duplicates(roomIds)) errors.push(`duplicate room id "${id}"`);
  for (const id of duplicates(itemIds)) errors.push(`duplicate item id "${id}"`);
  for (const id of duplicates(nodeIds)) errors.push(`duplicate node id "${id}"`);
  if (!roomIds.includes(level.startRoom)) errors.push(`level "${level.id}": unknown start room "${level.startRoom}"`);

  const checkItem = (node: Id, item: Id) => {
    if (!itemIds.includes(item)) errors.push(`node "${node}": unknown item "${item}"`);
  };

  for (const n of level.nodes) {
    if (!roomIds.includes(n.room)) errors.push(`node "${n.id}": unknown room "${n.room}"`);
    if (n.parent !== undefined && !nodeIds.includes(n.parent)) {
      errors.push(`node "${n.id}": unknown parent "${n.parent}"`);
    }
    for (const dep of n.enabledWhen ?? []) {
      if (!nodeIds.includes(dep)) errors.push(`node "${n.id}": unknown enabledWhen node "${dep}"`);
    }
    const m = n.mechanism;
    if (m.kind === 'take' || m.kind === 'useItem') checkItem(n.id, m.item);
    if (m.kind === 'door') {
      if (m.to !== 'EXIT' && !roomIds.includes(m.to)) errors.push(`node "${n.id}": unknown target room "${m.to}"`);
      if (m.key !== undefined) checkItem(n.id, m.key);
    }
    if (m.kind !== 'take' && m.kind !== 'clue' && m.kind !== 'door') {
      for (const e of m.effects) checkItem(n.id, e.item);
    }
    if (m.kind === 'code' && !/^\d+$/.test(m.code)) {
      errors.push(`node "${n.id}": code "${m.code}" is not all digits`);
    }
    if (m.kind === 'sequence') {
      const sorted = (a: Id[]) => [...a].sort().join('\u0000');
      if (m.parts.length !== m.order.length || sorted(m.parts) !== sorted(m.order)) {
        errors.push(`node "${n.id}": sequence order is not a permutation of parts`);
      }
    }
    if (m.kind === 'dial') {
      const ok = Number.isInteger(m.step) && m.step > 0 && Number.isInteger(m.target)
        && m.target >= 0 && m.target <= 719 && m.target % m.step === 0;
      if (!ok) errors.push(`node "${n.id}": dial target ${m.target} must be a multiple of step ${m.step} within 0..719`);
    }
  }

  const given = new Set<Id>();
  const used = new Set<Id>();
  for (const n of level.nodes) {
    const m = n.mechanism;
    if (m.kind === 'take') given.add(m.item);
    if (m.kind === 'useItem') used.add(m.item);
    if (m.kind === 'door' && m.key !== undefined) used.add(m.key);
    if (m.kind !== 'take' && m.kind !== 'clue' && m.kind !== 'door') {
      for (const e of m.effects) given.add(e.item);
    }
  }
  for (const id of itemIds) {
    if (!given.has(id)) errors.push(`item "${id}": given by nothing`);
    if (!used.has(id)) errors.push(`item "${id}": used by nothing`);
  }

  for (const h of level.hints) {
    if (!nodeIds.includes(h.node)) errors.push(`hint: unknown node "${h.node}"`);
  }
  for (const n of level.nodes) {
    const m = n.mechanism;
    const needsHint = m.kind !== 'clue' && !(m.kind === 'door' && m.key === undefined);
    if (needsHint && !level.hints.some((h) => h.node === n.id)) {
      errors.push(`node "${n.id}": missing hint entry`);
    }
  }
  return errors;
}

export function validateLevel(level: LevelDef): string[] {
  const errors = structuralErrors(level);
  if (errors.length > 0) return errors;

  const { state, rejected } = playSolution(level);
  for (const e of rejected) {
    if (e.type === 'rejected') errors.push(`solution: node "${e.node}" rejected (${e.reason})`);
  }
  if (!state.escaped) errors.push(`level "${level.id}": solution does not end escaped`);
  for (const n of level.nodes) {
    const m = n.mechanism;
    if (m.kind === 'clue' || (m.kind === 'door' && m.key === undefined)) continue;
    if (!state.solved.includes(n.id)) errors.push(`node "${n.id}": not solved after the solution`);
  }
  return errors;
}

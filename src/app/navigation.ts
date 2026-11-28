// Stack of camera close-ups. Pure logic: no three, no DOM.
import type { Id, LevelDef, NodeDef } from '../engine/types';
import type { NavState, TapOutcome } from '../scene/api';

export type { NavState, TapOutcome } from '../scene/api';

export function enterRoom(room: Id): NavState {
  return { room, focus: [] };
}

export function back(nav: NavState): NavState {
  if (nav.focus.length === 0) return nav;
  return { room: nav.room, focus: nav.focus.slice(0, -1) };
}

// Decides what a tap on a node's body means in the current view.
// Order: 'none' nodes are never tapped; a node whose parent is not in focus is ignored;
// a node with a close-up that is not on top of the stack gets focused (even when solved,
// so a solved clock can be approached again); a solved node with an unsolved 'none' child
// passes the tap on to that child; otherwise the node itself acts.
export function onTap(level: LevelDef, nav: NavState, nodeId: Id, solved: Id[]): TapOutcome {
  const node = level.nodes.find((n) => n.id === nodeId);
  if (!node || node.room !== nav.room || node.prefab === 'none') return { kind: 'ignore' };
  if (node.parent !== undefined && !nav.focus.includes(node.parent)) return { kind: 'ignore' };

  const top = nav.focus[nav.focus.length - 1];
  if (node.view && top !== node.id) {
    // Keep the chain that leads to this node's parent, then put the node on top.
    const keep = node.parent === undefined ? 0 : nav.focus.indexOf(node.parent) + 1;
    return { kind: 'focus', nav: { room: nav.room, focus: [...nav.focus.slice(0, keep), node.id] } };
  }

  if (solved.includes(node.id)) {
    const child = level.nodes.find(
      (n: NodeDef) => n.parent === node.id && n.prefab === 'none' && !solved.includes(n.id),
    );
    if (child) return { kind: 'act', node: child.id };
  }
  return { kind: 'act', node: node.id };
}

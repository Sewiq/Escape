import type * as THREE from 'three';
import type { GameEvent, Id, NodeDef } from '../engine/types';

export interface NavState { room: Id; focus: Id[] }
export type TapOutcome =
  | { kind: 'focus'; nav: NavState }
  | { kind: 'act'; node: Id }
  | { kind: 'ignore' };

export type LookDir = 'left' | 'right';

export interface ScreenRect { x: number; y: number; w: number; h: number }

export interface SceneController {
  screenRect(nodeOrPart: Id): ScreenRect | null;
  getNav(): NavState;
  back(): void;
  onNodeAction(fn: (node: Id, part?: Id) => void): void;
  onNavChange(fn: (nav: NavState) => void): void;
  previewDial(node: Id, minutes: number | null): void; // live preview of clock hands while the dial pad is open; null ends it
  look(deltaYawDeg: number): void; // eased look-around turn; positive turns left, clamped to the view's range
  canLook(dir: LookDir): boolean; // false at the limit of the look range in that direction
  onLookChange(fn: () => void): void; // the look angle (or its range) changed: drag, look(), view change
  frameCount(): number; // number of frames rendered so far
  dispose(): void;
}

export type ColorId = 'red' | 'green' | 'blue' | 'yellow';

export interface Palette {
  wall: number; wallTrim: number; floor: number; ceiling: number;
  wood: number; woodDark: number; woodLight: number;
  brass: number; iron: number; paper: number; fabric: number; glass: number;
  night: number; // the one cool accent: deep blue outside the windows
  lampGlow: number; shadow: number;
  book: Record<ColorId, number>; bookNeutral: number;
  mat(color: number, opts?: { emissive?: number; metallic?: boolean }): THREE.Material; // cached, flat-shaded, shared between instances
}

export interface PrefabInstance {
  object: THREE.Object3D;
  parts?: Record<Id, THREE.Object3D>;
  onEvent?(e: GameEvent, done: () => void): void;
  setState?(solved: boolean): void;
  setDial?(minutes: number | null): void; // clocks: show this time on the hands; null = back to the clock's own display for its current state
  update?(dtMs: number): boolean; // advance running animations; return true while still animating
}

export type Prefab = (node: NodeDef, palette: Palette) => PrefabInstance;

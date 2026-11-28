export type Id = string;
export type TextKey = string;

export type Effect = { type: 'giveItem'; item: Id };

export type Mechanism =
  | { kind: 'clue' } // tylko do obejrzenia
  | { kind: 'take'; item: Id } // stuknięcie daje przedmiot, raz
  | { kind: 'useItem'; item: Id; consume: boolean; effects: Effect[] }
  | { kind: 'code'; code: string; effects: Effect[] } // code: same cyfry
  | { kind: 'sequence'; parts: Id[]; order: Id[]; effects: Effect[] }
  | { kind: 'dial'; target: number; step: number; effects: Effect[] } // minuty 0..719
  | { kind: 'door'; to: Id | 'EXIT'; key?: Id };

export interface ViewDef {
  distance: number;
  height: number;
  yaw?: number;
}

export interface NodeDef {
  id: Id;
  room: Id;
  prefab: string; // nazwa klocka sceny
  params?: Record<string, unknown>; // parametry klocka
  position: [number, number, number]; // metry, układ pokoju
  rotationY?: number; // radiany
  parent?: Id; // węzeł, w którego zbliżeniu ten jest dostępny
  view?: ViewDef; // zbliżenie po stuknięciu
  enabledWhen?: Id[]; // wszystkie te węzły muszą być rozwiązane
  mechanism: Mechanism;
}

export interface RoomDef {
  id: Id;
  name: TextKey;
  size: [number, number, number];
  view: ViewDef;
}
export interface ItemDef {
  id: Id;
  name: TextKey;
  icon: string; // nazwa klocka-ikony
}
export interface HintDef {
  node: Id;
  texts: [TextKey, TextKey, TextKey];
}

export interface LevelDef {
  id: Id;
  title: TextKey;
  startRoom: Id;
  rooms: RoomDef[];
  items: ItemDef[];
  nodes: NodeDef[];
  hints: HintDef[]; // w kolejności rozwiązywania
  solution: Action[]; // przejście wzorcowe
}

export type Action =
  | { type: 'tap'; node: Id }
  | { type: 'select'; item: Id | null }
  | { type: 'enterCode'; node: Id; code: string }
  | { type: 'press'; node: Id; part: Id }
  | { type: 'setDial'; node: Id; minutes: number }
  | { type: 'hint' };

export type RejectReason = 'disabled' | 'needsItem' | 'wrongItem' | 'wrong' | 'locked';

export type GameEvent =
  | { type: 'taken'; node: Id; item: Id }
  | { type: 'given'; node: Id; item: Id }
  | { type: 'itemUsed'; node: Id; item: Id; consumed: boolean }
  | { type: 'solved'; node: Id }
  | { type: 'rejected'; node: Id; reason: RejectReason }
  | { type: 'sequenceProgress'; node: Id; count: number }
  | { type: 'sequenceReset'; node: Id }
  | { type: 'selected'; item: Id | null }
  | { type: 'moved'; room: Id }
  | { type: 'hint'; node: Id; level: 1 | 2 | 3; text: TextKey }
  | { type: 'escaped' };

export interface GameState {
  levelId: Id;
  room: Id;
  inventory: Id[];
  selected: Id | null;
  solved: Id[]; // rozwiązane/zabrane/odblokowane węzły
  sequence: Record<Id, Id[]>; // postęp sekwencji
  hintLevel: Record<Id, number>; // 0..3 na węzeł
  hintsUsed: number;
  escaped: boolean;
}

export interface Result {
  state: GameState;
  events: GameEvent[];
}

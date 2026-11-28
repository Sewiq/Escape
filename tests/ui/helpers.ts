import { vi } from 'vitest';
import { createGame, type Game } from '../../src/app/game';
import { loadSave, type StorageLike } from '../../src/app/save';
import type { Id } from '../../src/engine/types';
import type { NavState, SceneController } from '../../src/scene/api';
import { watchmaker } from '../../src/levels/watchmaker';
import type { AppDeps } from '../../src/ui/index';

export function memory(): StorageLike & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => void data.set(k, v),
    removeItem: (k) => void data.delete(k),
  };
}

export interface FakeScene extends SceneController {
  setFocus(focus: Id[]): void;
  act(node: Id, part?: Id): void;
  previewDial: ReturnType<typeof vi.fn> & SceneController['previewDial'];
  look: ReturnType<typeof vi.fn> & SceneController['look'];
  /** Current look angle in degrees (positive = left), clamped to ±maxLookDeg. */
  lookDeg: number;
  maxLookDeg: number;
  back: ReturnType<typeof vi.fn> & SceneController['back'];
  dispose: ReturnType<typeof vi.fn> & SceneController['dispose'];
}

export function fakeScene(game: Game): FakeScene {
  let nav: NavState = { room: game.getState().room, focus: [] };
  const navFns: ((n: NavState) => void)[] = [];
  const actFns: ((node: Id, part?: Id) => void)[] = [];
  const lookFns: (() => void)[] = [];
  const emit = () => navFns.forEach((f) => f(nav));
  const scene = {
    screenRect: () => null,
    getNav: () => nav,
    back: vi.fn(() => {
      nav = { ...nav, focus: nav.focus.slice(0, -1) };
      emit();
    }),
    onNodeAction: (fn) => void actFns.push(fn),
    onNavChange: (fn) => void navFns.push(fn),
    previewDial: vi.fn(),
    lookDeg: 0,
    maxLookDeg: 70,
    look: vi.fn((d: number) => {
      scene.lookDeg = Math.max(-scene.maxLookDeg, Math.min(scene.maxLookDeg, scene.lookDeg + d));
      lookFns.forEach((f) => f());
    }),
    canLook: (dir: 'left' | 'right') =>
      dir === 'left' ? scene.lookDeg < scene.maxLookDeg : scene.lookDeg > -scene.maxLookDeg,
    onLookChange: (fn: () => void) => void lookFns.push(fn),
    frameCount: () => 0,
    dispose: vi.fn(),
    setFocus(focus) {
      nav = { ...nav, focus };
      emit();
    },
    act(node: Id, part?: Id) {
      actFns.forEach((f) => f(node, part));
    },
  } as FakeScene;
  return scene;
}

export function makeGame(opts: { storage?: StorageLike | null; resume?: boolean } = {}) {
  const clock = { t: 1000 };
  const game = createGame(watchmaker, {
    storage: opts.storage ?? null,
    now: () => clock.t,
    resume: opts.resume ?? false,
  });
  return { game, clock };
}

/** Replays the level solution up to (not including) the first action matching `stop`. */
export function playUntil(game: Game, stop: (a: (typeof watchmaker.solution)[number]) => boolean): void {
  for (const a of watchmaker.solution) {
    if (stop(a)) return;
    game.dispatch(a);
  }
}

export function appHarness(opts: { saved?: boolean } = {}) {
  const storage = memory();
  const clock = { t: 1000 };
  if (opts.saved) {
    const g = createGame(watchmaker, { storage, now: () => clock.t, resume: false });
    g.dispatch({ type: 'tap', node: 'coat' });
  }
  const sessions: { game: Game; scene: FakeScene; resume: boolean }[] = [];
  const deps: AppDeps = {
    level: watchmaker,
    hasSave: () => loadSave(storage, watchmaker.id) !== null,
    createSession(resume) {
      const game = createGame(watchmaker, { storage, now: () => clock.t, resume });
      const scene = fakeScene(game);
      sessions.push({ game, scene, resume });
      return { game, scene };
    },
  };
  const current = () => {
    const s = sessions[sessions.length - 1];
    if (!s) throw new Error('no session');
    return s;
  };
  return { storage, clock, deps, sessions, current };
}

export const q = (root: ParentNode, sel: string): HTMLElement | null => root.querySelector<HTMLElement>(sel);
export function must(root: ParentNode, sel: string): HTMLElement {
  const el = q(root, sel);
  if (!el) throw new Error(`missing ${sel}`);
  return el;
}
export const tap = (root: ParentNode, sel: string): void => must(root, sel).click();

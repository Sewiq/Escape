import './ui.css';
import type { Game } from '../app/game';
import type { Id, LevelDef } from '../engine/types';
import type { SceneController } from '../scene/api';
import { mountCodePad } from './codePad';
import { mountDialPad } from './dialPad';
import { el } from './dom';
import { mountEndScreen } from './endScreen';
import { mountHintPanel, type HintPanel } from './hintPanel';
import { mountHud } from './hud';
import { mountInventory } from './inventory';
import { mountLookButtons } from './lookButtons';
import { mountMenu } from './menu';
import type { AudioLike, Mounted } from './types';

export type { AudioLike, Mounted } from './types';

export interface AppDeps {
  level: LevelDef;
  hasSave(): boolean;
  /**
   * Creates game + scene (the coordinator supplies it). With resume = false it starts over and
   * drops the old save. Throws Error('no-webgl') after showing its own message when there is no WebGL.
   */
  createSession(resume: boolean): { game: Game; scene: SceneController };
  audio?: AudioLike;
  /** Real item icons; falls back to item names. */
  iconFor?: (icon: string) => Element | null;
}

/** Why the game clock is stopped; it runs only while there is no reason at all. */
export type PauseReason = 'hidden' | 'landscape';

export interface MountedApp extends Mounted {
  /** Adds or clears a pause reason (main.ts feeds the rotate notice in here). */
  setPaused(reason: PauseReason, on: boolean): void;
}

export function mountApp(root: HTMLElement, deps: AppDeps): MountedApp {
  const { level } = deps;
  const layer = el('div', { class: 'esc-ui' });
  root.append(layer);

  let session: { game: Game; scene: SceneController } | null = null;
  let sessionToken = 0; // invalidates scene callbacks of disposed sessions
  let parts: Mounted[] = [];
  let hints: HintPanel | null = null;
  let pad: Mounted | null = null;
  let padNode: Id | null = null; // the node whose code or dial pad is open
  let modal: Mounted | null = null;
  let offGame: (() => void) | null = null;
  const pauseReasons = new Set<PauseReason>();
  if (document.visibilityState === 'hidden') pauseReasons.add('hidden');

  const applyPause = (): void => {
    if (!session) return;
    if (pauseReasons.size > 0) session.game.pause();
    else session.game.resume();
  };
  const setPaused = (reason: PauseReason, on: boolean): void => {
    if (on) pauseReasons.add(reason);
    else pauseReasons.delete(reason);
    applyPause();
  };

  const closePad = (): void => {
    pad?.destroy();
    pad = null;
    padNode = null;
  };
  const closePanels = (): void => {
    closePad();
    hints?.close();
  };

  const setModal = (m: Mounted | null): void => {
    modal = m;
    layer.classList.toggle('has-modal', m !== null);
  };

  function showMenu(): void {
    setModal(mountMenu(layer, {
      title: level.title,
      hasSave: deps.hasSave(),
      onStart: (resume) => {
        modal?.destroy();
        setModal(null);
        startSession(resume);
      },
    }));
  }

  function onNodeAction(game: Game, scene: SceneController, nodeId: Id, part?: Id): void {
    const node = level.nodes.find((n) => n.id === nodeId);
    const st = game.getState();
    const kind = node?.mechanism.kind;
    const ready =
      node !== undefined &&
      !st.solved.includes(node.id) &&
      (node.enabledWhen ?? []).every((id) => st.solved.includes(id));
    // Pads and the hint panel have their own close buttons: other taps leave them open.
    if (node && ready && (kind === 'code' || kind === 'dial')) {
      if (padNode === node.id) return; // already open: keep what has been entered
      closePanels(); // a different pad replaces the current one
      pad = kind === 'code'
        ? mountCodePad(layer, { game, node, onClose: closePad })
        : mountDialPad(layer, {
          game,
          node,
          preview: (m) => scene.previewDial(node.id, m),
          onClose: closePad,
        });
      padNode = node.id;
    } else if (part !== undefined) {
      game.dispatch({ type: 'press', node: nodeId, part });
    } else {
      game.dispatch({ type: 'tap', node: nodeId });
    }
  }

  /** Resuming a save that cannot be shown (any error but no-webgl) starts over instead of a blank screen. */
  function createSession(resume: boolean): { game: Game; scene: SceneController } | null {
    try {
      return deps.createSession(resume);
    } catch (err) {
      if (err instanceof Error && err.message === 'no-webgl') return null;
      if (!resume) throw err;
      console.warn('could not resume the saved game, starting over', err);
      return deps.createSession(false);
    }
  }

  function startSession(resume: boolean): void {
    const s = createSession(resume);
    if (!s) return;
    session = s;
    applyPause();
    const token = ++sessionToken;
    const { game, scene } = s;

    scene.onNodeAction((node, part) => {
      if (token === sessionToken && !modal) onNodeAction(game, scene, node, part);
    });

    const hintPanel = mountHintPanel(layer, { game });
    hints = hintPanel;
    parts = [
      mountLookButtons(layer, { scene }),
      mountHud(layer, {
        game,
        scene,
        audio: deps.audio,
        onHint: () => {
          closePad();
          hintPanel.request();
        },
      }),
      mountInventory(layer, { game, items: level.items, iconFor: deps.iconFor }),
      hintPanel,
    ];

    offGame = game.subscribe((events, state) => {
      if (events.some((e) => e.type === 'moved')) closePad(); // its node stayed in the other room
      if (events.some((e) => e.type === 'escaped') && !modal) {
        closePanels();
        setModal(mountEndScreen(layer, {
          elapsedMs: game.getElapsedMs(),
          hintsUsed: state.hintsUsed,
          onReplay: () => {
            endSession();
            startSession(false);
          },
        }));
      }
    });
  }

  function endSession(): void {
    closePad();
    parts.forEach((p) => p.destroy());
    parts = [];
    hints = null;
    modal?.destroy();
    setModal(null);
    offGame?.();
    offGame = null;
    sessionToken++;
    session?.scene.dispose();
    session = null;
  }

  const onVisibility = (): void => setPaused('hidden', document.visibilityState === 'hidden');
  document.addEventListener('visibilitychange', onVisibility);

  const audio = deps.audio;
  const unlock = (): void => {
    root.removeEventListener('pointerdown', unlock, true);
    audio?.unlock();
  };
  if (audio) root.addEventListener('pointerdown', unlock, true);

  showMenu();

  return {
    setPaused,
    destroy() {
      endSession();
      modal?.destroy();
      setModal(null);
      document.removeEventListener('visibilitychange', onVisibility);
      root.removeEventListener('pointerdown', unlock, true);
      layer.remove();
    },
  };
}

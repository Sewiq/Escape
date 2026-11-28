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
  /** Creates game + scene (the coordinator supplies it). */
  createSession(resume: boolean): { game: Game; scene: SceneController };
  /** Drops the stored save (used when resuming it fails). */
  discardSave?(): void;
  audio?: AudioLike;
  /** Real item icons; falls back to item names. */
  iconFor?: (icon: string, name: string) => Element | null;
}

/** Why the game clock is stopped; it runs only while no reason is active. */
export type PauseReason = 'hidden' | 'landscape';

export interface MountedApp extends Mounted {
  /** Turns one pause reason on or off (the rotate notice drives `landscape`). */
  setPauseReason(reason: PauseReason, active: boolean): void;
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
  let padNode: Id | null = null; // the node whose code/dial pad is open
  let modal: Mounted | null = null;
  let offGame: (() => void) | null = null;

  // The single pause gate: the page being hidden and the phone held sideways both stop the clock.
  const pauseReasons = new Set<PauseReason>();
  if (document.visibilityState === 'hidden') pauseReasons.add('hidden');
  const applyPause = (): void => {
    if (!session) return;
    if (pauseReasons.size > 0) session.game.pause();
    else session.game.resume();
  };
  const setPauseReason = (reason: PauseReason, active: boolean): void => {
    if (active) pauseReasons.add(reason);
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
    const opensPad = node !== undefined && ready && (kind === 'code' || kind === 'dial');
    if (opensPad && padNode === node.id) return; // its pad is already open: keep the digits
    if (node && opensPad) {
      // another pad (and the hint panel) gives way to this one
      closePanels();
      pad =
        kind === 'code'
          ? mountCodePad(layer, { game, node, onClose: closePad })
          : mountDialPad(layer, {
              game,
              node,
              preview: (m) => scene.previewDial(node.id, m),
              onClose: closePad,
            });
      padNode = node.id;
    } else if (part !== undefined) {
      // actions without a pad leave an open pad and the hint panel alone
      game.dispatch({ type: 'press', node: nodeId, part });
    } else {
      game.dispatch({ type: 'tap', node: nodeId });
    }
  }

  /**
   * Creates the session; a save that cannot be resumed (whatever the reason, except a missing
   * WebGL, which the coordinator reports itself) is discarded and a fresh game starts instead,
   * so "Continue" never leaves a blank screen.
   */
  function createSession(resume: boolean): { game: Game; scene: SceneController } {
    try {
      return deps.createSession(resume);
    } catch (err) {
      if (!resume || (err instanceof Error && err.message === 'no-webgl')) throw err;
      deps.discardSave?.();
      return deps.createSession(false);
    }
  }

  function startSession(resume: boolean): void {
    const s = createSession(resume);
    session = s;
    const token = ++sessionToken;
    const { game, scene } = s;
    applyPause(); // a session started while hidden or sideways starts paused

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
      if (events.some((e) => e.type === 'moved')) closePad(); // a pad belongs to the room it was opened in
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

  const onVisibility = (): void => setPauseReason('hidden', document.visibilityState === 'hidden');
  document.addEventListener('visibilitychange', onVisibility);

  const audio = deps.audio;
  const unlock = (): void => {
    root.removeEventListener('pointerdown', unlock, true);
    audio?.unlock();
  };
  if (audio) root.addEventListener('pointerdown', unlock, true);

  showMenu();

  return {
    setPauseReason,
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

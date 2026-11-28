import { createAudio, soundFor } from './app/audio';
import { createGame } from './app/game';
import { clearSave, loadSave, safeStorage } from './app/save';
import { t } from './i18n';
import { watchmaker } from './levels/watchmaker';
import { createScene } from './scene/sceneController';
import { mountApp, type AppDeps, type Mounted } from './ui/index';

import './scene/prefabs/all'; // registers the real furniture prefabs
import { itemIcon } from './scene/itemIcons';
import { registerPwa } from './app/pwa';
import { mountRotateNotice } from './ui/rotateNotice';

const root = document.querySelector<HTMLElement>('#app');
const canvas = document.querySelector<HTMLCanvasElement>('#scene');
if (!root || !canvas) throw new Error('missing #app or #scene');

const storage = safeStorage();
const audio = createAudio(storage);
const debug = new URLSearchParams(location.search).has('debug');
let app: Mounted | null = null;
let currentGame: { pause(): void; resume(): void } | null = null; // paused while the phone is held sideways

function showNoWebgl(): void {
  app?.destroy();
  app = null;
  const msg = document.createElement('p');
  msg.className = 'no-webgl';
  msg.setAttribute('role', 'alert');
  msg.textContent = t('ui.noWebgl');
  root!.replaceChildren(msg);
}

function webglAvailable(): boolean {
  try {
    const probe = document.createElement('canvas');
    return Boolean(probe.getContext('webgl2') ?? probe.getContext('webgl'));
  } catch {
    return false;
  }
}

const deps: AppDeps = {
  level: watchmaker,
  hasSave: () => loadSave(storage, watchmaker) !== null,
  createSession(resume) {
    if (!resume) clearSave(storage, watchmaker.id); // "start over" must not leave the old save behind
    const game = createGame(watchmaker, { storage, now: Date.now, resume });
    currentGame = game;
    let scene;
    try {
      scene = createScene(canvas, game);
    } catch (err) {
      if (err instanceof Error && err.message === 'no-webgl') showNoWebgl();
      throw err;
    }
    game.subscribe((events) => {
      for (const e of events) {
        const sound = soundFor(e);
        if (sound) audio.play(sound);
        if (e.type === 'solved' && e.node === 'machine-levers') audio.play('gear');
      }
    });
    if (debug) (window as unknown as { __escape: unknown }).__escape = { game, scene };
    return { game, scene };
  },
  discardSave: () => clearSave(storage, watchmaker.id),
  audio,
  iconFor: itemIcon,
};

if (webglAvailable()) app = mountApp(root, deps);
else showNoWebgl();

mountRotateNotice(document.body, { onLandscape: () => currentGame?.pause(), onPortrait: () => currentGame?.resume() });
registerPwa();

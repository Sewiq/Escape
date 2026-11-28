import { createAudio, soundFor } from './app/audio';
import { createGame } from './app/game';
import { clearSave, loadSave, safeStorage } from './app/save';
import { t } from './i18n';
import { watchmaker } from './levels/watchmaker';
import { createScene } from './scene/sceneController';
import { mountApp, type AppDeps, type Mounted } from './ui/index';

// ── COORDINATOR: real prefabs and item icons (static imports, added once the modules exist) ──
// import './scene/prefabs/all';
// import { iconFor } from './scene/itemIcons';
const itemIcons: AppDeps['iconFor'] = undefined; // → `iconFor` from './scene/itemIcons'
// ── end COORDINATOR ──

const root = document.querySelector<HTMLElement>('#app');
const canvas = document.querySelector<HTMLCanvasElement>('#scene');
if (!root || !canvas) throw new Error('missing #app or #scene');

const storage = safeStorage();
const audio = createAudio(storage);
const debug = new URLSearchParams(location.search).has('debug');
let app: Mounted | null = null;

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
  hasSave: () => loadSave(storage, watchmaker.id) !== null,
  createSession(resume) {
    if (!resume) clearSave(storage, watchmaker.id); // "start over" must not leave the old save behind
    const game = createGame(watchmaker, { storage, now: Date.now, resume });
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
  audio,
  iconFor: itemIcons,
};

if (webglAvailable()) app = mountApp(root, deps);
else showNoWebgl();

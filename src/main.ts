import { createGame } from './app/game';
import type { StorageLike } from './app/save';
import { t } from './i18n';
import { watchmaker } from './levels/watchmaker';
import { createScene } from './scene/sceneController';

function storage(): StorageLike | null {
  try {
    const s = window.localStorage;
    s.getItem('escape.probe');
    return s;
  } catch {
    return null; // private mode or blocked storage: play without saving
  }
}

const game = createGame(watchmaker, { storage: storage(), now: () => Date.now(), resume: true });
document.addEventListener('visibilitychange', () => (document.hidden ? game.pause() : game.resume()));

const canvas = document.querySelector<HTMLCanvasElement>('#scene');
if (!canvas) throw new Error('missing #scene canvas');

try {
  const scene = createScene(canvas, game);
  scene.onNodeAction((node, part) =>
    game.dispatch(part === undefined ? { type: 'tap', node } : { type: 'press', node, part }),
  );
  if (new URLSearchParams(location.search).has('debug')) {
    (window as unknown as { __escape: unknown }).__escape = { game, scene };
  }
} catch (err) {
  if (!(err instanceof Error) || err.message !== 'no-webgl') throw err;
  const msg = document.createElement('p');
  msg.className = 'no-webgl';
  msg.setAttribute('role', 'alert');
  msg.textContent = t('ui.noWebgl');
  document.querySelector('#app')?.appendChild(msg);
}

// Dev-only page: mounts the overlay UI over a gradient with a fake scene.
// Open /dev/ui-preview.html with `npm run dev`. `window.__preview` exposes { game, scene }.
import { createGame, type Game } from '../src/app/game';
import { loadSave, safeStorage } from '../src/app/save';
import type { Id } from '../src/engine/types';
import { pl } from '../src/i18n/pl';
import { watchmaker } from '../src/levels/watchmaker';
import type { NavState, SceneController } from '../src/scene/api';
import { mountApp } from '../src/ui/index';

// Texts the UI needs that pl.ts does not have yet (preview only; real ones belong in pl.ts).
const PREVIEW_TEXTS: Record<string, string> = {
  'ui.ok': 'Zatwierdź',
  'ui.close': 'Zamknij',
  'ui.playAgain': 'Zagraj ponownie',
  'ui.digitUp': 'Cyfra w górę',
  'ui.digitDown': 'Cyfra w dół',
  'ui.inventory': 'Ekwipunek',
};
for (const [k, v] of Object.entries(PREVIEW_TEXTS)) if (!(k in pl)) pl[k] = v;

interface PreviewScene extends SceneController {
  setFocus(f: Id[]): void;
  act(node: Id, part?: Id): void;
}

function fakeScene(game: Game): PreviewScene {
  let nav: NavState = { room: game.getState().room, focus: [] };
  const navFns: ((n: NavState) => void)[] = [];
  const actFns: ((n: Id, p?: Id) => void)[] = [];
  return {
    screenRect: () => null,
    getNav: () => nav,
    back() {
      nav = { ...nav, focus: nav.focus.slice(0, -1) };
      navFns.forEach((f) => f(nav));
    },
    onNodeAction: (fn) => void actFns.push(fn),
    onNavChange: (fn) => void navFns.push(fn),
    previewDial: (node, m) => console.log('previewDial', node, m),
    frameCount: () => 0,
    dispose: () => {},
    setFocus(f) {
      nav = { ...nav, focus: f };
      navFns.forEach((fn) => fn(nav));
    },
    act: (n, p) => actFns.forEach((f) => f(n, p)),
  };
}

const storage = safeStorage();
let muted = false;
const root = document.getElementById('app')!;

const keyIcon = (): Element => {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('viewBox', '0 0 48 48');
  s.innerHTML =
    '<circle cx="15" cy="24" r="9" fill="none" stroke="#9a7428" stroke-width="5"/><path d="M24 24h19M37 24v7M42 24v5" stroke="#9a7428" stroke-width="5" stroke-linecap="round"/>';
  return s;
};

mountApp(root, {
  level: watchmaker,
  hasSave: () => loadSave(storage, watchmaker.id) !== null,
  createSession(resume) {
    const game = createGame(watchmaker, { storage, now: () => performance.now(), resume });
    const scene = fakeScene(game);
    (window as unknown as { __preview: unknown }).__preview = { game, scene };
    return { game, scene };
  },
  audio: {
    play: (n) => console.log('play', n),
    isMuted: () => muted,
    setMuted: (m) => (muted = m),
    unlock: () => console.log('audio unlocked'),
  },
  iconFor: (icon) => (icon === 'key-small' ? keyIcon() : null),
});

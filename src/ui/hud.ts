import type { Game } from '../app/game';
import type { SceneController } from '../scene/api';
import { t } from '../i18n';
import { button, el, formatTime, icons } from './dom';
import type { AudioLike, Mounted } from './types';

export interface HudDeps {
  game: Game;
  scene: SceneController;
  onHint(): void;
  audio?: AudioLike;
}

export function mountHud(root: HTMLElement, deps: HudDeps): Mounted {
  const { game, scene, audio } = deps;
  let alive = true;

  const back = button({ class: 'esc-hud-btn esc-back', 'data-ui': 'back', 'aria-label': t('ui.back') }, [
    icons.back(),
    el('span', { class: 'esc-back-label', text: t('ui.back') }),
  ], () => scene.back());
  const time = el('div', { class: 'esc-time', 'data-ui': 'time', role: 'timer', 'aria-live': 'off' });
  const hint = button({ class: 'esc-hud-btn esc-round', 'data-ui': 'hint', 'aria-label': t('ui.hint') }, [icons.hint()], () =>
    deps.onHint(),
  );
  const right = el('div', { class: 'esc-hud-right' }, [hint]);

  let mute: HTMLButtonElement | null = null;
  const renderMute = () => {
    if (!mute || !audio) return;
    const m = audio.isMuted();
    mute.setAttribute('aria-label', t(m ? 'ui.unmute' : 'ui.mute'));
    mute.setAttribute('aria-pressed', m ? 'true' : 'false');
    mute.replaceChildren(m ? icons.muted() : icons.sound());
  };
  if (audio) {
    mute = button({ class: 'esc-hud-btn esc-round', 'data-ui': 'mute' }, [], () => {
      audio.setMuted(!audio.isMuted());
      renderMute();
    });
    renderMute();
    right.append(mute);
  }

  const bar = el('div', { class: 'esc-hud', 'data-ui': 'hud' }, [
    el('div', { class: 'esc-hud-left' }, [back]),
    el('div', { class: 'esc-hud-center' }, [time]),
    right,
  ]);

  const renderNav = () => {
    back.hidden = scene.getNav().focus.length === 0;
  };
  const renderTime = () => {
    time.textContent = formatTime(game.getElapsedMs());
  };
  // SceneController has no unsubscribe, so the listener checks `alive`.
  scene.onNavChange(() => {
    if (alive) renderNav();
  });
  renderNav();
  renderTime();
  const timer = setInterval(renderTime, 1000);

  root.append(bar);
  return {
    destroy() {
      alive = false;
      clearInterval(timer);
      bar.remove();
    },
  };
}

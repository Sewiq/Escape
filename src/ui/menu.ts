import type { TextKey } from '../engine/types';
import { t } from '../i18n';
import { button, el, icons } from './dom';
import type { Mounted } from './types';

export interface MenuDeps {
  title: TextKey;
  hasSave: boolean;
  onStart(resume: boolean): void;
}

export function mountMenu(root: HTMLElement, deps: MenuDeps): Mounted {
  const actions = el('div', { class: 'esc-actions' });
  const card = el('div', { class: 'esc-card esc-menu-card' }, [
    icons.ornament(),
    el('h1', { class: 'esc-title', text: t(deps.title) }),
    actions,
  ]);
  // Workshop picture (public/menu-bg.jpg, made by scripts/make-art.mjs) behind the start menu only.
  // Relative URL: resolves against the page, so it works under any hosting sub-path.
  const bg = el('img', { class: 'esc-menu-bg', src: 'menu-bg.jpg', alt: '', 'aria-hidden': 'true', decoding: 'async' });
  const shade = el('div', { class: 'esc-menu-shade' });
  const view = el('div', { class: 'esc-modal esc-menu', 'data-ui': 'menu' }, [bg, shade, card]);

  const primary = (key: TextKey, ui: string, onTap: () => void) =>
    button({ class: 'esc-btn esc-btn-primary', 'data-ui': ui }, [t(key)], onTap);
  const secondary = (key: TextKey, ui: string, onTap: () => void) =>
    button({ class: 'esc-btn esc-btn-secondary', 'data-ui': ui }, [t(key)], onTap);

  function showMain(): void {
    if (deps.hasSave) {
      const cont = primary('ui.continue', 'continue', () => deps.onStart(true));
      actions.replaceChildren(cont, secondary('ui.restart', 'restart', showConfirm));
    } else {
      actions.replaceChildren(primary('ui.start', 'start', () => deps.onStart(false)));
    }
  }

  function showConfirm(): void {
    actions.replaceChildren(
      el('p', { class: 'esc-confirm-text', role: 'alert', text: t('ui.confirm') }),
      button({ class: 'esc-btn esc-btn-danger', 'data-ui': 'confirm-restart' }, [t('ui.restart')], () => deps.onStart(false)),
      secondary('ui.cancel', 'cancel', showMain),
    );
  }

  showMain();
  root.append(view);
  return { destroy: () => view.remove() };
}

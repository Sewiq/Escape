import { t } from '../i18n';
import { button, el, formatTime, icons } from './dom';
import type { Mounted } from './types';

export interface EndScreenDeps {
  elapsedMs: number;
  hintsUsed: number;
  onReplay(): void;
}

export function mountEndScreen(root: HTMLElement, deps: EndScreenDeps): Mounted {
  const view = el('div', { class: 'esc-modal esc-end', 'data-ui': 'end-screen', role: 'dialog', 'aria-modal': 'true' }, [
    el('div', { class: 'esc-card esc-end-card' }, [
      icons.ornament(),
      el('h1', { class: 'esc-end-title', text: t('ui.escaped') }),
      el('dl', { class: 'esc-stats' }, [
        el('div', { class: 'esc-stat' }, [el('dd', { text: t('ui.time', { time: formatTime(deps.elapsedMs) }) })]),
        el('div', { class: 'esc-stat' }, [el('dd', { text: t('ui.hintsUsed', { count: deps.hintsUsed }) })]),
      ]),
      el('div', { class: 'esc-actions' }, [
        button({ class: 'esc-btn esc-btn-primary', 'data-ui': 'replay' }, [t('ui.playAgain')], deps.onReplay),
      ]),
    ]),
  ]);
  root.append(view);
  return { destroy: () => view.remove() };
}

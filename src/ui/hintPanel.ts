import type { Game } from '../app/game';
import { t } from '../i18n';
import { button, el, icons } from './dom';
import type { Mounted } from './types';

export interface HintPanelDeps {
  game: Game;
  onClose?(): void;
}

export interface HintPanel extends Mounted {
  /** Asks the engine for the next hint step and shows it (stays at 3/3). */
  request(): void;
  close(): void;
  isOpen(): boolean;
}

export function mountHintPanel(root: HTMLElement, deps: HintPanelDeps): HintPanel {
  const { game } = deps;
  let panel: HTMLElement | null = null;

  function close(): void {
    if (!panel) return;
    panel.remove();
    panel = null;
    deps.onClose?.();
  }

  function show(level: number, textKey: string): void {
    const pips = el('div', { class: 'esc-hint-pips', 'aria-hidden': 'true' }, [1, 2, 3].map((i) =>
      el('span', { class: `esc-pip${i <= level ? ' is-on' : ''}` }),
    ));
    const next = el('div', { class: 'esc-panel esc-hint', 'data-ui': 'hint-panel', role: 'dialog', 'aria-modal': 'false' }, [
      button({ class: 'esc-close', 'data-ui': 'close', 'aria-label': t('ui.close') }, [icons.close()], close),
      el('div', { class: 'esc-hint-head' }, [
        el('h2', { class: 'esc-hint-title', text: t('ui.hint') }),
        pips,
        el('span', { class: 'esc-hint-step', 'data-ui': 'hint-step', text: `${level}/3` }),
      ]),
      el('p', { class: 'esc-hint-text', 'data-ui': 'hint-text', 'aria-live': 'polite', text: t(textKey) }),
    ]);
    if (panel) panel.replaceWith(next);
    else root.append(next);
    panel = next;
  }

  return {
    request() {
      const ev = game.dispatch({ type: 'hint' }).find((e) => e.type === 'hint');
      if (ev && ev.type === 'hint') show(ev.level, ev.text);
    },
    close,
    isOpen: () => panel !== null,
    destroy() {
      panel?.remove();
      panel = null;
    },
  };
}

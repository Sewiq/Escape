import type { Game } from '../app/game';
import type { NodeDef } from '../engine/types';
import { t } from '../i18n';
import { button, el, icons, shaker, symbolIcon } from './dom';
import type { Mounted } from './types';

export interface CodePadDeps {
  game: Game;
  node: NodeDef;
  onClose(): void;
}

export function mountCodePad(root: HTMLElement, deps: CodePadDeps): Mounted {
  const { game, node } = deps;
  const length = node.mechanism.kind === 'code' ? node.mechanism.code.length : 3;
  const rawSymbols = node.params?.['symbols'];
  const symbols: unknown[] = Array.isArray(rawSymbols) ? rawSymbols : [];
  const digits = new Array<number>(length).fill(0);

  const panel = el('div', { class: 'esc-panel esc-code', 'data-ui': 'code-pad', role: 'dialog', 'aria-modal': 'false' });
  const shake = shaker(panel);
  const digitEls: HTMLElement[] = [];

  const wheels = el('div', { class: 'esc-wheels' });
  for (let i = 0; i < length; i++) {
    const sym = symbols[i];
    const symEl = typeof sym === 'string' ? symbolIcon(sym) : null;
    const digit = el('div', { class: 'esc-wheel-digit', 'data-ui': 'digit', 'aria-live': 'polite', text: '0' });
    digitEls.push(digit);
    const step = (d: number) => () => {
      digits[i] = ((digits[i] ?? 0) + d + 10) % 10;
      digit.textContent = String(digits[i]);
    };
    wheels.append(
      el('div', { class: 'esc-wheel', 'data-wheel': i }, [
        el('div', { class: 'esc-wheel-symbol', 'data-symbol': typeof sym === 'string' ? sym : undefined }, [symEl]),
        button({ class: 'esc-wheel-btn', 'data-ui': 'up', 'aria-label': t('ui.digitUp') }, [icons.up()], step(1)),
        el('div', { class: 'esc-wheel-window' }, [digit]),
        button({ class: 'esc-wheel-btn', 'data-ui': 'down', 'aria-label': t('ui.digitDown') }, [icons.down()], step(-1)),
      ]),
    );
  }

  const confirm = (): void => {
    const events = game.dispatch({ type: 'enterCode', node: node.id, code: digits.join('') });
    if (events.some((e) => e.type === 'solved' && e.node === node.id)) deps.onClose();
    else if (events.some((e) => e.type === 'rejected')) shake.shake();
  };

  panel.append(
    button({ class: 'esc-close', 'data-ui': 'close', 'aria-label': t('ui.close') }, [icons.close()], deps.onClose),
    wheels,
    button({ class: 'esc-btn esc-btn-primary esc-confirm', 'data-ui': 'confirm' }, [icons.check(), t('ui.ok')], confirm),
  );
  root.append(panel);
  return {
    destroy() {
      shake.dispose();
      panel.remove();
    },
  };
}

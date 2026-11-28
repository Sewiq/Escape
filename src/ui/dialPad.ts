import type { Game } from '../app/game';
import type { NodeDef } from '../engine/types';
import { t } from '../i18n';
import { button, el, icons, shaker, svg } from './dom';
import type { Mounted } from './types';

export interface DialPadDeps {
  game: Game;
  node: NodeDef;
  /** Live preview on the 3D clock: minutes 0..719 on open and on every change; null when closed unsolved. */
  preview(minutes: number | null): void;
  onClose(): void;
}

const DAY = 720;

/** 0 → "12:00", 275 → "4:35". */
export function formatDial(minutes: number): string {
  const h = Math.floor(minutes / 60) % 12;
  const m = minutes % 60;
  return `${h === 0 ? 12 : h}:${String(m).padStart(2, '0')}`;
}

export function mountDialPad(root: HTMLElement, deps: DialPadDeps): Mounted {
  const { game, node } = deps;
  let minutes = 0;
  let solved = false;

  const panel = el('div', { class: 'esc-panel esc-dial', 'data-ui': 'dial-pad', role: 'dialog', 'aria-modal': 'false' });
  const shake = shaker(panel);
  const readout = el('div', { class: 'esc-dial-readout', 'data-ui': 'readout', 'aria-live': 'polite' });

  // Little clock face mirroring the readout.
  const face = svg(
    '0 0 100 100',
    '<circle cx="50" cy="50" r="46" class="esc-face-rim"/><circle cx="50" cy="50" r="40" class="esc-face"/>' +
      Array.from({ length: 12 }, (_, i) => {
        const a = (i / 12) * Math.PI * 2;
        const r1 = i % 3 === 0 ? 30 : 33;
        return `<line x1="${50 + Math.sin(a) * r1}" y1="${50 - Math.cos(a) * r1}" x2="${50 + Math.sin(a) * 37}" y2="${50 - Math.cos(a) * 37}" class="esc-face-tick"/>`;
      }).join('') +
      '<line x1="50" y1="50" x2="50" y2="28" class="esc-hand-h"/><line x1="50" y1="50" x2="50" y2="17" class="esc-hand-m"/><circle cx="50" cy="50" r="3.5" class="esc-face-pin"/>',
    'esc-dial-face',
  );
  const hourHand = face.querySelector('.esc-hand-h');
  const minuteHand = face.querySelector('.esc-hand-m');

  function render(): void {
    readout.textContent = formatDial(minutes);
    hourHand?.setAttribute('transform', `rotate(${(minutes / DAY) * 360} 50 50)`);
    minuteHand?.setAttribute('transform', `rotate(${((minutes % 60) / 60) * 360} 50 50)`);
  }
  const change = (d: number) => () => {
    minutes = (((minutes + d) % DAY) + DAY) % DAY;
    render();
    deps.preview(minutes);
  };

  const confirm = (): void => {
    const events = game.dispatch({ type: 'setDial', node: node.id, minutes });
    if (events.some((e) => e.type === 'solved' && e.node === node.id)) {
      solved = true;
      deps.onClose();
    }
    else if (events.some((e) => e.type === 'rejected')) shake.shake();
  };

  const stepBtn = (ui: string, label: string, d: number) =>
    button({ class: 'esc-btn esc-btn-step', 'data-ui': ui }, [label], change(d));

  panel.append(
    button({ class: 'esc-close', 'data-ui': 'close', 'aria-label': t('ui.close') }, [icons.close()], deps.onClose),
    el('div', { class: 'esc-dial-top' }, [face, readout]),
    el('div', { class: 'esc-dial-grid' }, [
      stepBtn('h-1', `−1 ${t('ui.unitHour')}`, -60),
      stepBtn('h+1', `+1 ${t('ui.unitHour')}`, 60),
      stepBtn('m-5', `−5 ${t('ui.unitMin')}`, -5),
      stepBtn('m+5', `+5 ${t('ui.unitMin')}`, 5),
    ]),
    button({ class: 'esc-btn esc-btn-primary esc-confirm', 'data-ui': 'confirm' }, [icons.check(), t('ui.ok')], confirm),
  );
  render();
  root.append(panel);
  deps.preview(minutes); // the 3D clock shows what the readout shows
  let open = true;
  return {
    destroy() {
      if (!open) return;
      open = false;
      shake.dispose();
      panel.remove();
      if (!solved) deps.preview(null); // back to the clock's own unsolved display
    },
  };
}

// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { t } from '../../src/i18n';
import { watchmaker } from '../../src/levels/watchmaker';
import { mountMenu } from '../../src/ui/menu';
import { mountInventory } from '../../src/ui/inventory';
import { mountCodePad } from '../../src/ui/codePad';
import { mountDialPad } from '../../src/ui/dialPad';
import { mountHintPanel } from '../../src/ui/hintPanel';
import { mountHud } from '../../src/ui/hud';
import { mountEndScreen } from '../../src/ui/endScreen';
import { mountLookButtons } from '../../src/ui/lookButtons';
import { fakeScene, makeGame, must, playUntil, q, tap } from './helpers';

const node = (id: string) => {
  const n = watchmaker.nodes.find((x) => x.id === id);
  if (!n) throw new Error(id);
  return n;
};

let root: HTMLElement;
beforeEach(() => {
  root = document.createElement('div');
  document.body.appendChild(root);
});
afterEach(() => {
  root.remove();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('menu', () => {
  it('offers only Start without a save', () => {
    const onStart = vi.fn();
    mountMenu(root, { title: watchmaker.title, hasSave: false, onStart });
    expect(root.textContent).toContain(t(watchmaker.title));
    expect(q(root, '[data-ui="continue"]')).toBeNull();
    expect(must(root, '[data-ui="start"]').textContent).toContain(t('ui.start'));
    tap(root, '[data-ui="start"]');
    expect(onStart).toHaveBeenCalledWith(false);
  });

  it('shows the workshop picture behind the menu, by a relative URL (works under any sub-path)', () => {
    const m = mountMenu(root, { title: watchmaker.title, hasSave: false, onStart: vi.fn() });
    const img = must(root, '[data-ui="menu"] img.esc-menu-bg') as HTMLImageElement;
    expect(img.getAttribute('src')).toBe('menu-bg.jpg');
    expect(img.getAttribute('alt')).toBe('');
    m.destroy();
    expect(q(root, 'img.esc-menu-bg')).toBeNull();
    mountEndScreen(root, { elapsedMs: 0, hintsUsed: 0, onReplay: vi.fn() });
    expect(q(root, 'img.esc-menu-bg')).toBeNull();
  });

  it('offers Continue and Restart (with confirmation) when a save exists', () => {
    const onStart = vi.fn();
    mountMenu(root, { title: watchmaker.title, hasSave: true, onStart });
    expect(q(root, '[data-ui="start"]')).toBeNull();
    expect(must(root, '[data-ui="continue"]').textContent).toContain(t('ui.continue'));
    tap(root, '[data-ui="continue"]');
    expect(onStart).toHaveBeenCalledWith(true);
    onStart.mockClear();
    tap(root, '[data-ui="restart"]');
    expect(onStart).not.toHaveBeenCalled();
    expect(root.textContent).toContain(t('ui.confirm'));
    tap(root, '[data-ui="cancel"]');
    expect(q(root, '[data-ui="confirm-restart"]')).toBeNull();
    tap(root, '[data-ui="restart"]');
    tap(root, '[data-ui="confirm-restart"]');
    expect(onStart).toHaveBeenCalledWith(false);
  });
});

describe('inventory', () => {
  it('renders five slots and toggles selection', () => {
    const { game } = makeGame();
    mountInventory(root, { game, items: watchmaker.items });
    expect(root.querySelectorAll('[data-ui="slot"]').length).toBe(5);
    game.dispatch({ type: 'tap', node: 'coat' });
    const slot = must(root, '[data-item="small-key"]');
    expect(slot.textContent).toContain(t('item.small-key'));
    slot.click();
    expect(game.getState().selected).toBe('small-key');
    expect(must(root, '[data-item="small-key"]').getAttribute('aria-pressed')).toBe('true');
    must(root, '[data-item="small-key"]').click();
    expect(game.getState().selected).toBeNull();
    expect(must(root, '[data-item="small-key"]').getAttribute('aria-pressed')).toBe('false');
  });

  it('uses iconFor when it returns an element', () => {
    const { game } = makeGame();
    const iconFor = vi.fn(() => {
      const s = document.createElement('span');
      s.className = 'test-icon';
      return s;
    });
    mountInventory(root, { game, items: watchmaker.items, iconFor });
    game.dispatch({ type: 'tap', node: 'coat' });
    expect(iconFor).toHaveBeenCalledWith('key-small');
    expect(q(root, '[data-item="small-key"] .test-icon')).not.toBeNull();
  });
});

describe('code pad', () => {
  it('wheels wrap 9→0 and 0→9', () => {
    const { game } = makeGame();
    mountCodePad(root, { game, node: node('study-lock'), onClose: vi.fn() });
    const digit = () => must(root, '[data-wheel="0"] [data-ui="digit"]').textContent;
    expect(digit()).toBe('0');
    tap(root, '[data-wheel="0"] [data-ui="down"]');
    expect(digit()).toBe('9');
    tap(root, '[data-wheel="0"] [data-ui="up"]');
    expect(digit()).toBe('0');
  });

  it('shows the lock symbols above the wheels', () => {
    const { game } = makeGame();
    mountCodePad(root, { game, node: node('study-lock'), onClose: vi.fn() });
    expect(root.querySelectorAll('[data-wheel]').length).toBe(3);
    expect(q(root, '[data-wheel="0"] [data-symbol="moon"]')).not.toBeNull();
    expect(q(root, '[data-wheel="2"] [data-symbol="star"]')).not.toBeNull();
  });

  it('a wrong code shakes and stays open, 352 solves and closes', () => {
    const { game } = makeGame();
    const onClose = vi.fn();
    mountCodePad(root, { game, node: node('study-lock'), onClose });
    tap(root, '[data-ui="confirm"]');
    expect(onClose).not.toHaveBeenCalled();
    expect(must(root, '[data-ui="code-pad"]').classList.contains('is-shaking')).toBe(true);
    const set = (w: number, n: number) => {
      for (let i = 0; i < n; i++) tap(root, `[data-wheel="${w}"] [data-ui="up"]`);
    };
    set(0, 3);
    set(1, 5);
    set(2, 2);
    tap(root, '[data-ui="confirm"]');
    expect(game.getState().solved).toContain('study-lock');
    expect(onClose).toHaveBeenCalled();
  });
});

describe('dial pad', () => {
  function setup() {
    const { game } = makeGame();
    playUntil(game, (a) => a.type === 'setDial');
    const scene = fakeScene(game);
    const onClose = vi.fn();
    mountDialPad(root, { game, node: node('wall-clock-dial'), preview: (m) => scene.previewDial('wall-clock-dial', m), onClose });
    const readout = () => must(root, '[data-ui="readout"]').textContent;
    return { game, scene, onClose, readout };
  }

  it('steps by 5 minutes and 1 hour, wrapping within 12 hours, previewing each change', () => {
    const { scene, readout } = setup();
    expect(readout()).toBe('12:00');
    tap(root, '[data-ui="m-5"]');
    expect(readout()).toBe('11:55');
    expect(scene.previewDial).toHaveBeenLastCalledWith('wall-clock-dial', 715);
    tap(root, '[data-ui="m+5"]');
    expect(readout()).toBe('12:00');
    expect(scene.previewDial).toHaveBeenLastCalledWith('wall-clock-dial', 0);
    tap(root, '[data-ui="h-1"]');
    expect(readout()).toBe('11:00');
    expect(scene.previewDial).toHaveBeenLastCalledWith('wall-clock-dial', 660);
    tap(root, '[data-ui="h+1"]');
    tap(root, '[data-ui="h+1"]');
    expect(readout()).toBe('1:00');
    expect(scene.previewDial).toHaveBeenLastCalledWith('wall-clock-dial', 60);
  });

  it('a wrong time shakes and stays open; 4:35 solves and closes', () => {
    const { game, onClose, readout } = setup();
    tap(root, '[data-ui="confirm"]');
    expect(onClose).not.toHaveBeenCalled();
    expect(must(root, '[data-ui="dial-pad"]').classList.contains('is-shaking')).toBe(true);
    for (let i = 0; i < 4; i++) tap(root, '[data-ui="h+1"]');
    for (let i = 0; i < 7; i++) tap(root, '[data-ui="m+5"]');
    expect(readout()).toBe('4:35');
    tap(root, '[data-ui="confirm"]');
    expect(game.getState().solved).toContain('wall-clock-dial');
    expect(game.getState().inventory).toContain('workshop-key');
    expect(onClose).toHaveBeenCalled();
  });
});

describe('hint panel', () => {
  it('shows level 1..3 and stays at 3/3', () => {
    const { game } = makeGame();
    const panel = mountHintPanel(root, { game });
    expect(q(root, '[data-ui="hint-panel"]')).toBeNull();
    panel.request();
    expect(must(root, '[data-ui="hint-text"]').textContent).toBe(t('hint.coat.1'));
    expect(must(root, '[data-ui="hint-step"]').textContent).toBe('1/3');
    panel.request();
    expect(must(root, '[data-ui="hint-text"]').textContent).toBe(t('hint.coat.2'));
    expect(must(root, '[data-ui="hint-step"]').textContent).toBe('2/3');
    panel.request();
    expect(must(root, '[data-ui="hint-step"]').textContent).toBe('3/3');
    panel.request();
    expect(must(root, '[data-ui="hint-step"]').textContent).toBe('3/3');
    expect(must(root, '[data-ui="hint-text"]').textContent).toBe(t('hint.coat.3'));
    expect(game.getState().hintsUsed).toBe(3);
    tap(root, '[data-ui="close"]');
    expect(q(root, '[data-ui="hint-panel"]')).toBeNull();
  });
});

describe('hud', () => {
  it('shows back only with a non-empty focus and calls scene.back()', () => {
    const { game } = makeGame();
    const scene = fakeScene(game);
    mountHud(root, { game, scene, onHint: vi.fn() });
    const back = () => must(root, '[data-ui="back"]');
    expect(back().hidden).toBe(true);
    scene.setFocus(['dresser']);
    expect(back().hidden).toBe(false);
    back().click();
    expect(scene.back).toHaveBeenCalled();
    expect(back().hidden).toBe(true);
  });

  it('shows elapsed time as mm:ss, refreshed every second', () => {
    vi.useFakeTimers();
    const { game, clock } = makeGame();
    mountHud(root, { game, scene: fakeScene(game), onHint: vi.fn() });
    expect(must(root, '[data-ui="time"]').textContent).toBe('00:00');
    clock.t += 65_000;
    vi.advanceTimersByTime(1000);
    expect(must(root, '[data-ui="time"]').textContent).toBe('01:05');
  });

  it('wires hint and mute buttons', () => {
    const { game } = makeGame();
    const onHint = vi.fn();
    let muted = false;
    const audio = { play: vi.fn(), unlock: vi.fn(), isMuted: () => muted, setMuted: vi.fn((m: boolean) => (muted = m)) };
    mountHud(root, { game, scene: fakeScene(game), onHint, audio });
    tap(root, '[data-ui="hint"]');
    expect(onHint).toHaveBeenCalled();
    const mute = must(root, '[data-ui="mute"]');
    expect(mute.getAttribute('aria-label')).toBe(t('ui.mute'));
    mute.click();
    expect(audio.setMuted).toHaveBeenCalledWith(true);
    expect(mute.getAttribute('aria-label')).toBe(t('ui.unmute'));
  });

  it('has no mute button without audio', () => {
    const { game } = makeGame();
    mountHud(root, { game, scene: fakeScene(game), onHint: vi.fn() });
    expect(q(root, '[data-ui="mute"]')).toBeNull();
  });
});

describe('look buttons', () => {
  it('turn the view 35° per tap, disable at the limit and hide in close-ups', () => {
    const { game } = makeGame();
    const scene = fakeScene(game);
    mountLookButtons(root, { scene });
    const left = must(root, '[data-ui="look-left"]') as HTMLButtonElement;
    const right = must(root, '[data-ui="look-right"]') as HTMLButtonElement;
    expect(left.getAttribute('aria-label')).toBe(t('ui.lookLeft'));
    expect(right.getAttribute('aria-label')).toBe(t('ui.lookRight'));
    expect(left.disabled || right.disabled).toBe(false);

    left.click();
    expect(scene.look).toHaveBeenLastCalledWith(35);
    left.click();
    expect(scene.lookDeg).toBe(70);
    expect(left.disabled).toBe(true);
    expect(right.disabled).toBe(false);
    right.click();
    expect(scene.look).toHaveBeenLastCalledWith(-35);
    expect(left.disabled).toBe(false);

    scene.setFocus(['coat']);
    expect(left.hidden && right.hidden).toBe(true);
    scene.setFocus([]);
    expect(left.hidden || right.hidden).toBe(false);
  });
});

describe('end screen', () => {
  it('shows time, hints and a replay button', () => {
    const onReplay = vi.fn();
    mountEndScreen(root, { elapsedMs: 125_000, hintsUsed: 2, onReplay });
    expect(root.textContent).toContain(t('ui.escaped'));
    expect(root.textContent).toContain(t('ui.time', { time: '02:05' }));
    expect(root.textContent).toContain(t('ui.hintsUsed', { count: 2 }));
    // valid list markup: the stats are list items, no stray <dd> outside a <dl> group
    expect(root.querySelectorAll('.esc-stats > li').length).toBe(2);
    expect(root.querySelector('dd, dt, dl')).toBeNull();
    tap(root, '[data-ui="replay"]');
    expect(onReplay).toHaveBeenCalled();
  });
});

describe('destroy', () => {
  it('every module removes its nodes', () => {
    const { game } = makeGame();
    playUntil(game, (a) => a.type === 'setDial');
    const scene = fakeScene(game);
    const handles = [
      mountMenu(root, { title: watchmaker.title, hasSave: true, onStart: vi.fn() }),
      mountInventory(root, { game, items: watchmaker.items }),
      mountCodePad(root, { game, node: node('study-lock'), onClose: vi.fn() }),
      mountDialPad(root, { game, node: node('wall-clock-dial'), preview: vi.fn(), onClose: vi.fn() }),
      mountHintPanel(root, { game }),
      mountHud(root, { game, scene, onHint: vi.fn() }),
      mountLookButtons(root, { scene }),
      mountEndScreen(root, { elapsedMs: 0, hintsUsed: 0, onReplay: vi.fn() }),
    ];
    expect(root.children.length).toBeGreaterThan(0);
    handles.forEach((h) => h.destroy());
    expect(root.innerHTML).toBe('');
    // inventory no longer re-renders into the root
    game.dispatch({ type: 'select', item: 'gear' });
    expect(root.innerHTML).toBe('');
  });
});

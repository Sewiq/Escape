// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { t } from '../../src/i18n';
import { watchmaker } from '../../src/levels/watchmaker';
import { mountApp } from '../../src/ui/index';
import { appHarness, must, playUntil, q, tap } from './helpers';

let root: HTMLElement;
beforeEach(() => {
  root = document.createElement('div');
  document.body.appendChild(root);
});
afterEach(() => {
  root.remove();
  vi.useRealTimers();
  vi.restoreAllMocks();
  delete (document as { visibilityState?: unknown }).visibilityState;
});

function setVisibility(state: 'hidden' | 'visible') {
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => state });
  document.dispatchEvent(new Event('visibilitychange'));
}

describe('mountApp', () => {
  it('shows Continue only when a save exists and resumes it', () => {
    const fresh = appHarness();
    const a = mountApp(root, fresh.deps);
    expect(q(root, '[data-ui="continue"]')).toBeNull();
    expect(q(root, '[data-ui="start"]')).not.toBeNull();
    a.destroy();

    const saved = appHarness({ saved: true });
    mountApp(root, saved.deps);
    expect(q(root, '[data-ui="start"]')).toBeNull();
    tap(root, '[data-ui="continue"]');
    expect(saved.current().resume).toBe(true);
    expect(q(root, '[data-ui="menu"]')).toBeNull();
    expect(q(root, '[data-item="small-key"]')).not.toBeNull();
  });

  it('starting mounts HUD, inventory and opens pads for code/dial nodes', () => {
    const h = appHarness();
    mountApp(root, h.deps);
    expect(q(root, 'img.esc-menu-bg')).not.toBeNull();
    tap(root, '[data-ui="start"]');
    expect(h.current().resume).toBe(false);
    expect(q(root, 'img.esc-menu-bg')).toBeNull(); // the artwork belongs to the menu only
    expect(q(root, '[data-ui="hud"]')).not.toBeNull();
    expect(q(root, '[data-ui="inventory"]')).not.toBeNull();
    const { game, scene } = h.current();

    scene.act('coat');
    expect(game.getState().inventory).toContain('small-key');
    expect(q(root, '[data-item="small-key"]')).not.toBeNull();

    scene.act('study-lock');
    expect(q(root, '[data-ui="code-pad"]')).not.toBeNull();
    for (const [w, n] of [[0, 3], [1, 5], [2, 2]] as const) {
      for (let i = 0; i < n; i++) tap(root, `[data-wheel="${w}"] [data-ui="up"]`);
    }
    tap(root, '[data-ui="confirm"]');
    expect(q(root, '[data-ui="code-pad"]')).toBeNull();
    expect(game.getState().solved).toContain('study-lock');
  });

  it('dispatches press for parts and opens the dial pad with live preview', () => {
    const h = appHarness();
    mountApp(root, h.deps);
    tap(root, '[data-ui="start"]');
    const { game, scene } = h.current();
    for (const a of watchmaker.solution) {
      if (a.type === 'press') break;
      game.dispatch(a);
    }
    scene.act('bookshelf', 'blue');
    expect(game.getState().sequence['bookshelf']).toEqual(['blue']);
    for (const p of ['red', 'yellow', 'green']) scene.act('bookshelf', p);
    game.dispatch({ type: 'select', item: 'clock-hand' });
    scene.act('wall-clock-mount');
    scene.act('wall-clock-dial');
    expect(q(root, '[data-ui="dial-pad"]')).not.toBeNull();
    tap(root, '[data-ui="h+1"]');
    expect(scene.previewDial).toHaveBeenLastCalledWith('wall-clock-dial', 60);
  });

  it('dial pad previews its start value on open and clears the preview when closed unsolved', () => {
    const h = appHarness();
    mountApp(root, h.deps);
    tap(root, '[data-ui="start"]');
    const { game, scene } = h.current();
    for (const a of watchmaker.solution) {
      if (a.type === 'setDial') break;
      game.dispatch(a);
    }
    scene.act('wall-clock-dial');
    expect(must(root, '[data-ui="readout"]').textContent).toBe('12:00');
    expect(scene.previewDial).toHaveBeenLastCalledWith('wall-clock-dial', 0);
    tap(root, '[data-ui="h+1"]');
    tap(root, '[data-ui="close"]');
    expect(q(root, '[data-ui="dial-pad"]')).toBeNull();
    expect(scene.previewDial).toHaveBeenLastCalledWith('wall-clock-dial', null);

    // tapping a pad-less node keeps the pad and its preview; walking away closes and clears it
    scene.act('wall-clock-dial');
    tap(root, '[data-ui="m+5"]');
    scene.act('rug');
    expect(q(root, '[data-ui="dial-pad"]')).not.toBeNull();
    expect(scene.previewDial).toHaveBeenLastCalledWith('wall-clock-dial', 5);
    scene.act('door-hall-s');
    expect(q(root, '[data-ui="dial-pad"]')).toBeNull();
    expect(scene.previewDial).toHaveBeenLastCalledWith('wall-clock-dial', null);
    scene.act('door-study');

    // solving keeps the solved time on the clock: no clearing afterwards
    scene.act('wall-clock-dial');
    for (let i = 0; i < 4; i++) tap(root, '[data-ui="h+1"]');
    for (let i = 0; i < 7; i++) tap(root, '[data-ui="m+5"]');
    scene.previewDial.mockClear();
    tap(root, '[data-ui="confirm"]');
    expect(q(root, '[data-ui="dial-pad"]')).toBeNull();
    expect(game.getState().solved).toContain('wall-clock-dial');
    expect(scene.previewDial).not.toHaveBeenCalledWith('wall-clock-dial', null);
  });

  it('back button follows the scene focus', () => {
    const h = appHarness();
    mountApp(root, h.deps);
    tap(root, '[data-ui="start"]');
    const { scene } = h.current();
    expect(must(root, '[data-ui="back"]').hidden).toBe(true);
    scene.setFocus(['coat']);
    expect(must(root, '[data-ui="back"]').hidden).toBe(false);
    tap(root, '[data-ui="back"]');
    expect(scene.back).toHaveBeenCalledTimes(1);
    expect(must(root, '[data-ui="back"]').hidden).toBe(true);
  });

  it('hint button opens the hint panel with steps', () => {
    const h = appHarness();
    mountApp(root, h.deps);
    tap(root, '[data-ui="start"]');
    tap(root, '[data-ui="hint"]');
    expect(must(root, '[data-ui="hint-text"]').textContent).toBe(t('hint.coat.1'));
    expect(must(root, '[data-ui="hint-step"]').textContent).toBe('1/3');
    tap(root, '[data-ui="hint"]');
    tap(root, '[data-ui="hint"]');
    tap(root, '[data-ui="hint"]');
    expect(must(root, '[data-ui="hint-step"]').textContent).toBe('3/3');
  });

  describe('scene actions and open panels', () => {
    const wheelUp = (w: number, n: number): void => {
      for (let i = 0; i < n; i++) tap(root, `[data-wheel="${w}"] [data-ui="up"]`);
    };

    it('an action on the node whose pad is open keeps the pad and its digits', () => {
      const h = appHarness();
      mountApp(root, h.deps);
      tap(root, '[data-ui="start"]');
      const { scene } = h.current();
      scene.act('study-lock');
      const pad = must(root, '[data-ui="code-pad"]');
      wheelUp(0, 3);
      scene.act('study-lock');
      expect(must(root, '[data-ui="code-pad"]')).toBe(pad);
      expect(root.querySelectorAll('[data-ui="code-pad"]').length).toBe(1);
      expect(must(root, '[data-wheel="0"] [data-ui="digit"]').textContent).toBe('3');
    });

    it('an action on a pad-less node leaves an open pad alone', () => {
      const h = appHarness();
      mountApp(root, h.deps);
      tap(root, '[data-ui="start"]');
      const { game, scene } = h.current();
      scene.act('study-lock');
      wheelUp(1, 2);
      scene.act('coat');
      expect(game.getState().inventory).toContain('small-key');
      expect(q(root, '[data-ui="code-pad"]')).not.toBeNull();
      expect(must(root, '[data-wheel="1"] [data-ui="digit"]').textContent).toBe('2');
      scene.act('bookshelf', 'blue');
      expect(must(root, '[data-wheel="1"] [data-ui="digit"]').textContent).toBe('2');
    });

    it('an action on a pad-less node leaves the hint panel open', () => {
      const h = appHarness();
      mountApp(root, h.deps);
      tap(root, '[data-ui="start"]');
      const { game, scene } = h.current();
      tap(root, '[data-ui="hint"]');
      scene.act('grandfather-clock');
      expect(q(root, '[data-ui="hint-panel"]')).not.toBeNull();
      scene.act('coat');
      expect(game.getState().inventory).toContain('small-key');
      expect(q(root, '[data-ui="hint-panel"]')).not.toBeNull();
    });

    it('opening a different pad replaces the current one', () => {
      const h = appHarness();
      const safe = {
        id: 'safe', room: 'hall', prefab: 'codeLock', position: [0, 1, -2] as [number, number, number],
        mechanism: { kind: 'code' as const, code: '12', effects: [] },
      };
      mountApp(root, { ...h.deps, level: { ...watchmaker, nodes: [...watchmaker.nodes, safe] } });
      tap(root, '[data-ui="start"]');
      const { scene } = h.current();
      scene.act('study-lock');
      wheelUp(0, 4);
      scene.act('safe');
      expect(root.querySelectorAll('[data-ui="code-pad"]').length).toBe(1);
      expect(root.querySelectorAll('[data-ui="code-pad"] [data-wheel]').length).toBe(2);
      expect(must(root, '[data-wheel="0"] [data-ui="digit"]').textContent).toBe('0');
    });

    it('walking into another room closes an open pad', () => {
      const h = appHarness();
      mountApp(root, h.deps);
      tap(root, '[data-ui="start"]');
      const { game, scene } = h.current();
      playUntil(game, (a) => a.type === 'setDial');
      scene.act('wall-clock-dial');
      expect(q(root, '[data-ui="dial-pad"]')).not.toBeNull();
      scene.act('door-hall-s');
      expect(game.getState().room).toBe('hall');
      expect(q(root, '[data-ui="dial-pad"]')).toBeNull();
    });
  });

  it('shows the end screen after the solution and replays with a fresh session', () => {
    const h = appHarness();
    mountApp(root, h.deps);
    tap(root, '[data-ui="start"]');
    const first = h.current();
    first.game.dispatch({ type: 'hint' });
    first.game.dispatch({ type: 'hint' });
    h.clock.t += 125_000;
    for (const a of watchmaker.solution) first.game.dispatch(a);
    const end = must(root, '[data-ui="end-screen"]');
    expect(end.textContent).toContain(t('ui.escaped'));
    expect(end.textContent).toContain(t('ui.time', { time: '02:05' }));
    expect(end.textContent).toContain(t('ui.hintsUsed', { count: 2 }));
    tap(root, '[data-ui="replay"]');
    expect(first.scene.dispose).toHaveBeenCalled();
    expect(h.sessions.length).toBe(2);
    expect(h.current().resume).toBe(false);
    expect(q(root, '[data-ui="end-screen"]')).toBeNull();
    expect(q(root, '[data-ui="hud"]')).not.toBeNull();
    expect(root.querySelectorAll('[data-ui="hud"]').length).toBe(1);
  });

  it('ignores callbacks from the previous session after replay', () => {
    const h = appHarness();
    mountApp(root, h.deps);
    tap(root, '[data-ui="start"]');
    const first = h.current();
    for (const a of watchmaker.solution) first.game.dispatch(a);
    tap(root, '[data-ui="replay"]');
    const second = h.current();
    expect(second).not.toBe(first);
    const before = second.game.getState();
    const html = root.innerHTML;

    first.scene.setFocus(['coat']);
    first.scene.act('study-lock');
    first.scene.act('coat');
    first.scene.act('bookshelf', 'blue');
    first.game.dispatch({ type: 'tap', node: 'coat' });
    first.game.dispatch({ type: 'hint' });

    expect(second.game.getState()).toBe(before);
    expect(root.innerHTML).toBe(html);
    expect(must(root, '[data-ui="back"]').hidden).toBe(true);
    expect(q(root, '[data-ui="code-pad"]')).toBeNull();
    expect(q(root, '[data-ui="hint-panel"]')).toBeNull();
    expect(q(root, '[data-ui="end-screen"]')).toBeNull();
  });

  it('falls back to a fresh game when resuming the save throws', () => {
    const h = appHarness({ saved: true });
    const discardSave = vi.fn(() => h.storage.data.clear());
    const createSession = h.deps.createSession;
    mountApp(root, {
      ...h.deps,
      discardSave,
      createSession(resume) {
        if (resume) throw new Error('unknown room attic');
        return createSession(resume);
      },
    });
    tap(root, '[data-ui="continue"]');
    expect(discardSave).toHaveBeenCalledTimes(1);
    expect(h.sessions.length).toBe(1);
    expect(h.current().resume).toBe(false);
    expect(h.current().game.getState().inventory).toEqual([]);
    expect(q(root, '[data-ui="hud"]')).not.toBeNull();
    expect(q(root, '[data-ui="inventory"]')).not.toBeNull();
  });

  it('does not fall back when WebGL is missing', () => {
    const h = appHarness({ saved: true });
    const discardSave = vi.fn();
    const createSession = vi.fn((_resume: boolean): never => {
      throw new Error('no-webgl');
    });
    mountApp(root, { ...h.deps, discardSave, createSession });
    const errors: unknown[] = [];
    const onError = (e: ErrorEvent): void => {
      errors.push(e.error);
      e.preventDefault();
    };
    window.addEventListener('error', onError);
    tap(root, '[data-ui="continue"]');
    window.removeEventListener('error', onError);
    expect(errors).toEqual([new Error('no-webgl')]);
    expect(createSession).toHaveBeenCalledTimes(1);
    expect(discardSave).not.toHaveBeenCalled();
  });

  it('pauses on hidden and resumes on visible', () => {
    const h = appHarness();
    mountApp(root, h.deps);
    tap(root, '[data-ui="start"]');
    const { game } = h.current();
    h.clock.t += 1000;
    setVisibility('hidden');
    const at = game.getElapsedMs();
    h.clock.t += 5000;
    expect(game.getElapsedMs()).toBe(at);
    setVisibility('visible');
    h.clock.t += 2000;
    expect(game.getElapsedMs()).toBe(at + 2000);
  });

  describe('one pause gate for hidden page and landscape phone', () => {
    function started() {
      const h = appHarness();
      const app = mountApp(root, h.deps);
      tap(root, '[data-ui="start"]');
      const { game } = h.current();
      /** True when the game clock advances. */
      const running = (): boolean => {
        const at = game.getElapsedMs();
        h.clock.t += 1000;
        return game.getElapsedMs() > at;
      };
      return { app, running };
    }

    it('landscape, then hidden, then visible: stays paused until portrait', () => {
      const { app, running } = started();
      expect(running()).toBe(true);
      app.setPauseReason('landscape', true);
      expect(running()).toBe(false);
      setVisibility('hidden');
      expect(running()).toBe(false);
      setVisibility('visible');
      expect(running()).toBe(false);
      app.setPauseReason('landscape', false);
      expect(running()).toBe(true);
    });

    it('hidden, then landscape, then portrait while hidden: stays paused until visible', () => {
      const { app, running } = started();
      setVisibility('hidden');
      expect(running()).toBe(false);
      app.setPauseReason('landscape', true);
      app.setPauseReason('landscape', false);
      expect(running()).toBe(false);
      setVisibility('visible');
      expect(running()).toBe(true);
    });

    it('runs again once both reasons are cleared, in either order', () => {
      const { app, running } = started();
      app.setPauseReason('landscape', true);
      setVisibility('hidden');
      app.setPauseReason('landscape', false);
      expect(running()).toBe(false);
      setVisibility('visible');
      expect(running()).toBe(true);
      setVisibility('hidden');
      app.setPauseReason('landscape', true);
      setVisibility('visible');
      expect(running()).toBe(false);
      app.setPauseReason('landscape', false);
      expect(running()).toBe(true);
    });

    it('a session started while a reason is active starts paused', () => {
      const h = appHarness();
      const app = mountApp(root, h.deps);
      app.setPauseReason('landscape', true);
      tap(root, '[data-ui="start"]');
      const { game } = h.current();
      const at = game.getElapsedMs();
      h.clock.t += 3000;
      expect(game.getElapsedMs()).toBe(at);
      app.setPauseReason('landscape', false);
      h.clock.t += 1000;
      expect(game.getElapsedMs()).toBe(at + 1000);
    });

    it('a page mounted while hidden starts its session paused', () => {
      Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' });
      const h = appHarness();
      mountApp(root, h.deps);
      tap(root, '[data-ui="start"]');
      const { game } = h.current();
      const at = game.getElapsedMs();
      h.clock.t += 3000;
      expect(game.getElapsedMs()).toBe(at);
      setVisibility('visible');
      h.clock.t += 1000;
      expect(game.getElapsedMs()).toBe(at + 1000);
    });
  });

  it('unlocks audio on the first pointerdown and wires mute', () => {
    const h = appHarness();
    let muted = false;
    const audio = { play: vi.fn(), unlock: vi.fn(), isMuted: () => muted, setMuted: vi.fn((m: boolean) => (muted = m)) };
    mountApp(root, { ...h.deps, audio });
    root.dispatchEvent(new Event('pointerdown', { bubbles: true }));
    root.dispatchEvent(new Event('pointerdown', { bubbles: true }));
    expect(audio.unlock).toHaveBeenCalledTimes(1);
    tap(root, '[data-ui="start"]');
    tap(root, '[data-ui="mute"]');
    expect(audio.setMuted).toHaveBeenCalledWith(true);
  });

  it('destroy removes all nodes, timers and listeners', () => {
    vi.useFakeTimers();
    const h = appHarness();
    const app = mountApp(root, h.deps);
    tap(root, '[data-ui="start"]');
    const { game, scene } = h.current();
    const pause = vi.spyOn(game, 'pause');
    app.destroy();
    expect(root.innerHTML).toBe('');
    expect(vi.getTimerCount()).toBe(0);
    expect(scene.dispose).toHaveBeenCalled();
    setVisibility('hidden');
    expect(pause).not.toHaveBeenCalled();
    scene.setFocus(['coat']);
    scene.act('study-lock');
    game.dispatch({ type: 'tap', node: 'coat' });
    expect(root.innerHTML).toBe('');
  });
});

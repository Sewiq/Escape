// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { t } from '../../src/i18n';
import { watchmaker } from '../../src/levels/watchmaker';
import { mountApp } from '../../src/ui/index';
import { createGame } from '../../src/app/game';
import { appHarness, fakeScene, must, q, tap, type FakeScene } from './helpers';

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

  it('falls back to a fresh session when resuming the save throws', () => {
    const h = appHarness({ saved: true });
    const create = h.deps.createSession;
    h.deps.createSession = (resume) => {
      if (resume) throw new Error('unknown room attic');
      return create(resume);
    };
    mountApp(root, h.deps);
    tap(root, '[data-ui="continue"]');
    expect(h.sessions.map((s) => s.resume)).toEqual([false]);
    expect(q(root, '[data-ui="menu"]')).toBeNull();
    expect(q(root, '[data-ui="hud"]')).not.toBeNull();
    expect(h.current().game.getState().inventory).toEqual([]);
  });

  it('does not retry after a no-webgl failure (the coordinator shows its own message)', () => {
    const h = appHarness({ saved: true });
    const calls: boolean[] = [];
    h.deps.createSession = (resume) => {
      calls.push(resume);
      throw new Error('no-webgl');
    };
    mountApp(root, h.deps);
    tap(root, '[data-ui="continue"]');
    expect(calls).toEqual([true]);
    expect(q(root, '[data-ui="hud"]')).toBeNull();
  });

  it('starting mounts HUD, inventory and opens pads for code/dial nodes', () => {
    const h = appHarness();
    mountApp(root, h.deps);
    tap(root, '[data-ui="start"]');
    expect(h.current().resume).toBe(false);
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

    // tapping something else keeps the pad and its value (it has its own close button)
    scene.act('wall-clock-dial');
    tap(root, '[data-ui="m+5"]');
    scene.act('rug');
    expect(must(root, '[data-ui="readout"]').textContent).toBe('12:05');
    tap(root, '[data-ui="close"]');
    expect(q(root, '[data-ui="dial-pad"]')).toBeNull();
    expect(scene.previewDial).toHaveBeenLastCalledWith('wall-clock-dial', null);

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

  describe('scene taps while a panel is open', () => {
    const digits = () => [0, 1, 2].map((w) => must(root, `[data-wheel="${w}"] [data-ui="digit"]`).textContent);
    const openCodePad = () => {
      const h = appHarness();
      mountApp(root, h.deps);
      tap(root, '[data-ui="start"]');
      const { game, scene } = h.current();
      scene.act('study-lock');
      for (let i = 0; i < 3; i++) tap(root, '[data-wheel="0"] [data-ui="up"]');
      tap(root, '[data-wheel="1"] [data-ui="up"]');
      return { game, scene };
    };

    it('tapping the same node again keeps the open code pad with its digits', () => {
      const { scene } = openCodePad();
      const pad = must(root, '[data-ui="code-pad"]');
      scene.act('study-lock');
      expect(must(root, '[data-ui="code-pad"]')).toBe(pad);
      expect(digits()).toEqual(['3', '1', '0']);
    });

    it('tapping a node without a pad acts on it and keeps the code pad and its digits', () => {
      const { game, scene } = openCodePad();
      scene.act('coat');
      expect(game.getState().inventory).toContain('small-key');
      expect(q(root, '[data-ui="code-pad"]')).not.toBeNull();
      expect(digits()).toEqual(['3', '1', '0']);
    });

    it('tapping a node without a pad keeps the hint panel open', () => {
      const h = appHarness();
      mountApp(root, h.deps);
      tap(root, '[data-ui="start"]');
      tap(root, '[data-ui="hint"]');
      expect(q(root, '[data-ui="hint-panel"]')).not.toBeNull();
      h.current().scene.act('coat');
      expect(q(root, '[data-ui="hint-panel"]')).not.toBeNull();
    });

    it('walking into another room closes the pad left behind', () => {
      const { game, scene } = openCodePad();
      for (const a of watchmaker.solution.slice(0, 4)) game.dispatch(a); // code lock solved
      scene.act('study-lock'); // solved now: a plain tap, the pad stays
      expect(q(root, '[data-ui="code-pad"]')).not.toBeNull();
      scene.act('door-study');
      expect(game.getState().room).toBe('study');
      expect(q(root, '[data-ui="code-pad"]')).toBeNull();
    });

    it('opening a different pad replaces the current one', () => {
      // a level variant where the clock dial is usable right away, next to the code lock
      const level = {
        ...watchmaker,
        nodes: watchmaker.nodes.map((n) => (n.id === 'wall-clock-dial' ? { ...n, enabledWhen: [] } : n)),
      };
      const sessions: FakeScene[] = [];
      mountApp(root, {
        level,
        hasSave: () => false,
        createSession() {
          const game = createGame(level, { storage: null, now: () => 0, resume: false });
          const scene = fakeScene(game);
          sessions.push(scene);
          return { game, scene };
        },
      });
      tap(root, '[data-ui="start"]');
      const scene = sessions[0]!;
      scene.act('study-lock');
      expect(q(root, '[data-ui="code-pad"]')).not.toBeNull();
      scene.act('wall-clock-dial');
      expect(q(root, '[data-ui="code-pad"]')).toBeNull();
      expect(root.querySelectorAll('[data-ui="dial-pad"]').length).toBe(1);
      scene.act('study-lock');
      expect(q(root, '[data-ui="dial-pad"]')).toBeNull();
      expect(scene.previewDial).toHaveBeenLastCalledWith('wall-clock-dial', null);
      expect(root.querySelectorAll('[data-ui="code-pad"]').length).toBe(1);
    });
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

  describe('one pause gate for hidden page and landscape', () => {
    const started = () => {
      const h = appHarness();
      const app = mountApp(root, h.deps);
      tap(root, '[data-ui="start"]');
      return { h, app, game: h.current().game };
    };
    const runs = (h: ReturnType<typeof appHarness>, game: { getElapsedMs(): number }): boolean => {
      const at = game.getElapsedMs();
      h.clock.t += 1000;
      return game.getElapsedMs() !== at;
    };

    it('landscape, then hidden, then visible stays paused while still landscape', () => {
      const { h, app, game } = started();
      app.setPaused('landscape', true);
      expect(runs(h, game)).toBe(false);
      setVisibility('hidden');
      setVisibility('visible');
      expect(runs(h, game)).toBe(false);
      app.setPaused('landscape', false);
      expect(runs(h, game)).toBe(true);
    });

    it('hidden, then landscape and back to portrait while hidden stays paused until visible', () => {
      const { h, app, game } = started();
      setVisibility('hidden');
      app.setPaused('landscape', true);
      app.setPaused('landscape', false);
      expect(runs(h, game)).toBe(false);
      setVisibility('visible');
      expect(runs(h, game)).toBe(true);
    });

    it('a session started while a reason is active starts paused', () => {
      const h = appHarness();
      const app = mountApp(root, h.deps);
      app.setPaused('landscape', true);
      tap(root, '[data-ui="start"]');
      const { game } = h.current();
      expect(runs(h, game)).toBe(false);
      app.setPaused('landscape', false);
      expect(runs(h, game)).toBe(true);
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

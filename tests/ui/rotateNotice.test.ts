// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { t } from '../../src/i18n';
import { mountRotateNotice } from '../../src/ui/rotateNotice';

let root: HTMLElement;
let coarse = true;

function setSize(w: number, h: number, event: 'resize' | 'orientationchange' = 'resize'): void {
  Object.defineProperty(window, 'innerWidth', { configurable: true, value: w });
  Object.defineProperty(window, 'innerHeight', { configurable: true, value: h });
  window.dispatchEvent(new Event(event));
}

const notice = () => root.querySelector<HTMLElement>('[data-ui="rotate"]');
const visible = () => notice() !== null;

beforeEach(() => {
  root = document.createElement('div');
  document.body.appendChild(root);
  coarse = true;
  vi.stubGlobal(
    'matchMedia',
    vi.fn((query: string) => ({
      matches: query.includes('coarse') ? coarse : false,
      media: query,
      addEventListener: () => {},
      removeEventListener: () => {},
    })),
  );
  setSize(390, 844);
});
afterEach(() => {
  root.remove();
  vi.unstubAllGlobals();
});

function mount() {
  const deps = { onLandscape: vi.fn(), onPortrait: vi.fn() };
  const handle = mountRotateNotice(root, deps);
  return { deps, handle };
}

describe('mountRotateNotice', () => {
  it('stays hidden in portrait', () => {
    const { deps } = mount();
    expect(visible()).toBe(false);
    expect(deps.onLandscape).not.toHaveBeenCalled();
    expect(deps.onPortrait).not.toHaveBeenCalled();
  });

  it('shows the rotate text on landscape with a coarse pointer', () => {
    const { deps } = mount();
    setSize(844, 390);
    expect(visible()).toBe(true);
    expect(notice()!.textContent).toContain(t('ui.rotate'));
    expect(notice()!.querySelector('svg')).not.toBeNull();
    expect(deps.onLandscape).toHaveBeenCalledTimes(1);
  });

  it('reacts to orientationchange as well', () => {
    const { deps } = mount();
    setSize(844, 390, 'orientationchange');
    expect(visible()).toBe(true);
    expect(deps.onLandscape).toHaveBeenCalledTimes(1);
  });

  it('shows immediately when mounted in landscape', () => {
    setSize(844, 390);
    const { deps } = mount();
    expect(visible()).toBe(true);
    expect(deps.onLandscape).toHaveBeenCalledTimes(1);
  });

  it('does not show on a desktop (fine pointer)', () => {
    coarse = false;
    const { deps } = mount();
    setSize(1280, 800);
    expect(visible()).toBe(false);
    expect(deps.onLandscape).not.toHaveBeenCalled();
  });

  it('hides again on return to portrait and calls onPortrait', () => {
    const { deps } = mount();
    setSize(844, 390);
    setSize(390, 844);
    expect(visible()).toBe(false);
    expect(deps.onPortrait).toHaveBeenCalledTimes(1);
  });

  it('fires each callback once per change, not once per event', () => {
    const { deps } = mount();
    setSize(844, 390);
    setSize(850, 400);
    setSize(844, 390, 'orientationchange');
    expect(deps.onLandscape).toHaveBeenCalledTimes(1);
    setSize(390, 844);
    setSize(400, 850);
    expect(deps.onPortrait).toHaveBeenCalledTimes(1);
    setSize(844, 390);
    expect(deps.onLandscape).toHaveBeenCalledTimes(2);
  });

  it('destroy() removes the node and stops listening', () => {
    setSize(844, 390);
    const { deps, handle } = mount();
    expect(notice()).not.toBeNull();
    handle.destroy();
    expect(notice()).toBeNull();
    setSize(390, 844, 'orientationchange');
    setSize(844, 390);
    expect(notice()).toBeNull();
    expect(deps.onLandscape).toHaveBeenCalledTimes(1); // only the initial check, before destroy()
    expect(deps.onPortrait).not.toHaveBeenCalled();
  });
});

// Small DOM helpers shared by the UI modules. No framework, no globals.

type Attrs = Record<string, string | number | boolean | undefined>;
type Child = Node | string | null | undefined | false;

export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  attrs: Attrs = {},
  children: Child[] = [],
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === undefined || v === false) continue;
    if (k === 'class') node.className = String(v);
    else if (k === 'text') node.textContent = String(v);
    else node.setAttribute(k, v === true ? '' : String(v));
  }
  for (const c of children) if (c) node.append(c);
  return node;
}

/** A `<button type="button">` whose click runs `onTap`. */
export function button(attrs: Attrs, children: Child[], onTap: () => void): HTMLButtonElement {
  const b = el('button', { type: 'button', ...attrs }, children);
  b.addEventListener('click', (e) => {
    e.preventDefault();
    onTap();
  });
  return b;
}

const SVG_NS = 'http://www.w3.org/2000/svg';

/** Parses a trusted, hard-coded SVG fragment into an element. */
export function svg(viewBox: string, inner: string, cls = 'esc-icon'): SVGSVGElement {
  const s = document.createElementNS(SVG_NS, 'svg');
  s.setAttribute('viewBox', viewBox);
  s.setAttribute('aria-hidden', 'true');
  s.setAttribute('focusable', 'false');
  s.setAttribute('class', cls);
  s.innerHTML = inner;
  return s;
}

export const icons = {
  back: () => svg('0 0 24 24', '<path d="M14.5 5 7.5 12l7 7" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>'),
  forward: () => svg('0 0 24 24', '<path d="M9.5 5 16.5 12l-7 7" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>'),
  hint: () =>
    svg(
      '0 0 24 24',
      '<path d="M9 9.2a3 3 0 1 1 4.4 2.7c-.9.5-1.4 1.1-1.4 2.1v.6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/><circle cx="12" cy="18.2" r="1.5" fill="currentColor"/>',
    ),
  sound: () =>
    svg(
      '0 0 24 24',
      '<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" fill="currentColor"/><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
    ),
  muted: () =>
    svg(
      '0 0 24 24',
      '<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" fill="currentColor"/><path d="m15.5 9.5 5 5m0-5-5 5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
    ),
  close: () => svg('0 0 24 24', '<path d="m6.5 6.5 11 11m0-11-11 11" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>'),
  up: () => svg('0 0 24 24', '<path d="m6 15 6-6 6 6" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>'),
  down: () => svg('0 0 24 24', '<path d="m6 9 6 6 6-6" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>'),
  check: () => svg('0 0 24 24', '<path d="m5 12.5 4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>'),
  moon: () => svg('0 0 24 24', '<path d="M15.5 3.5a8.5 8.5 0 1 0 5 13.6A7 7 0 0 1 15.5 3.5z" fill="currentColor"/>', 'esc-symbol'),
  sun: () =>
    svg(
      '0 0 24 24',
      '<circle cx="12" cy="12" r="4.6" fill="currentColor"/><g stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M12 1.8v3M12 19.2v3M1.8 12h3M19.2 12h3M4.8 4.8l2.1 2.1M17.1 17.1l2.1 2.1M4.8 19.2l2.1-2.1M17.1 6.9l2.1-2.1"/></g>',
      'esc-symbol',
    ),
  star: () => svg('0 0 24 24', '<path d="m12 2.5 2.9 6.2 6.6.7-5 4.5 1.4 6.6L12 17.2l-5.9 3.3 1.4-6.6-5-4.5 6.6-.7z" fill="currentColor"/>', 'esc-symbol'),
  /** Small clock ornament for the menu and end screen. */
  ornament: () =>
    svg(
      '0 0 64 64',
      '<circle cx="32" cy="32" r="27" fill="none" stroke="currentColor" stroke-width="3"/><circle cx="32" cy="32" r="21" fill="none" stroke="currentColor" stroke-width="1.2" opacity=".6"/><g stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M32 8.5v4M32 51.5v4M8.5 32h4M51.5 32h4"/><path d="M32 32V18.5M32 32l9 6"/></g><circle cx="32" cy="32" r="2.6" fill="currentColor"/>',
      'esc-ornament',
    ),
};

export type SymbolName = 'moon' | 'sun' | 'star';
export function symbolIcon(name: string): SVGSVGElement | null {
  return name === 'moon' || name === 'sun' || name === 'star' ? icons[name]() : null;
}

/** mm:ss, minutes not capped at 59. */
export function formatTime(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

/** Restartable shake: re-adds the class; removes it when the animation ends or after `ms`. */
export function shaker(target: HTMLElement, ms = 450): { shake(): void; dispose(): void } {
  let timer: ReturnType<typeof setTimeout> | null = null;
  const clear = () => {
    if (timer !== null) clearTimeout(timer);
    timer = null;
  };
  return {
    shake() {
      clear();
      target.classList.remove('is-shaking');
      void target.offsetWidth; // restart the CSS animation
      target.classList.add('is-shaking');
      timer = setTimeout(() => {
        timer = null;
        target.classList.remove('is-shaking');
      }, ms);
    },
    dispose: clear,
  };
}

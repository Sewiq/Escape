import './rotateNotice.css';
import { t } from '../i18n';

export interface RotateNoticeDeps {
  onLandscape(): void;
  onPortrait(): void;
}

const SVG_NS = 'http://www.w3.org/2000/svg';

// A phone tipped on its side with a curved arrow turning it upright.
const DRAWING = `
  <g fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round">
    <g class="esc-rotate-phone">
      <rect x="18" y="34" width="60" height="34" rx="6" stroke-width="4"/>
      <circle cx="71" cy="51" r="2.5" fill="currentColor" stroke="none"/>
    </g>
    <path d="M30 22 A30 30 0 0 1 74 18" stroke-width="4"/>
    <path d="M66 10 L75 18 L65 25" stroke-width="4"/>
  </g>`;

/** Full-screen "turn the phone upright" overlay for touch devices held in landscape. */
export function mountRotateNotice(root: HTMLElement, deps: RotateNoticeDeps): { destroy(): void } {
  const node = document.createElement('div');
  node.className = 'esc-rotate';
  node.dataset.ui = 'rotate';
  node.setAttribute('role', 'alertdialog');
  node.setAttribute('aria-live', 'assertive');

  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 96 80');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('class', 'esc-rotate-icon');
  svg.innerHTML = DRAWING;

  const text = document.createElement('p');
  text.className = 'esc-rotate-text';
  text.textContent = t('ui.rotate');

  node.append(svg, text); // attached only while shown, so portrait pages carry no extra UI

  let landscape = false;

  const isLandscapeTouch = (): boolean =>
    window.innerWidth > window.innerHeight &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(pointer: coarse)').matches;

  const check = (): void => {
    const now = isLandscapeTouch();
    if (now === landscape) return;
    landscape = now;
    if (now) {
      root.append(node);
      deps.onLandscape();
    } else {
      node.remove();
      deps.onPortrait();
    }
  };

  window.addEventListener('resize', check);
  window.addEventListener('orientationchange', check);
  check();

  return {
    destroy() {
      window.removeEventListener('resize', check);
      window.removeEventListener('orientationchange', check);
      node.remove();
    },
  };
}

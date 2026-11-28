// Inventory icons: the generated image (public/art/item-<icon>.png) when the art manifest has one,
// otherwise a simple, bold drawing readable at 40 px, drawn as inline SVG.
import { artManifest, type ArtManifest } from './art';

const SVG_NS = 'http://www.w3.org/2000/svg';
const OUTLINE = '#2b1d12';
const BRASS = '#d9a441';
const BRASS_LIGHT = '#f0c86a';
const IRON = '#6a6a74';
const IRON_LIGHT = '#9a9aa4';

// Each icon is SVG markup inside a 48×48 viewBox.
const ICONS: Record<string, string> = {
  // small, plain brass key: round bow, short shank, two teeth
  'key-small': `
    <g transform="rotate(-40 24 24) translate(24 24) scale(1.2) translate(-24 -24)" stroke="${OUTLINE}" stroke-width="2.3" stroke-linejoin="round">
      <circle cx="14" cy="24" r="7.5" fill="${BRASS}"/>
      <circle cx="14" cy="24" r="2.8" fill="#fff8e6"/>
      <path d="M21 21.5 H38 V26.5 H36 V31 H32 V26.5 H29.5 V30 H26 V26.5 H21 Z" fill="${BRASS}"/>
    </g>`,
  // clock minute hand on a hinted dial: long shaft, arrow tip, brass pivot
  'clock-hand': `
    <circle cx="24" cy="24" r="20" fill="none" stroke="${OUTLINE}" stroke-width="2" stroke-dasharray="2 4.3" opacity="0.55"/>
    <g transform="rotate(45 24 24)" stroke="${OUTLINE}" stroke-width="2.2" stroke-linejoin="round">
      <path d="M20.5 41 L21.5 14 L15.5 14 L24 2.5 L32.5 14 L26.5 14 L27.5 41 Z" fill="#2b2420"/>
      <circle cx="24" cy="35" r="5.5" fill="${BRASS}"/>
      <circle cx="24" cy="35" r="1.8" fill="${OUTLINE}"/>
    </g>`,
  // brass gear with ten teeth and a hole
  gear: `<path d="${gearPath(24, 24, 20, 15.5, 10)}" fill="${BRASS}" stroke="${OUTLINE}" stroke-width="2.5" stroke-linejoin="round"/>
    <circle cx="24" cy="24" r="9" fill="${BRASS_LIGHT}" stroke="${OUTLINE}" stroke-width="2"/>
    <circle cx="24" cy="24" r="4" fill="#fff8e6" stroke="${OUTLINE}" stroke-width="2.5"/>`,
  // big iron key: square bow with a square hole, long shank, chunky bit
  'key-iron': `
    <g transform="rotate(-40 24 24)" stroke="${OUTLINE}" stroke-width="2.5" stroke-linejoin="round">
      <rect x="2.5" y="15" width="16" height="18" rx="3" fill="${IRON}"/>
      <rect x="7" y="20" width="7" height="8" fill="#e8e2d4"/>
      <path d="M18.5 21 H45 V27 H18.5 Z" fill="${IRON_LIGHT}"/>
      <path d="M36 27 H45 V36 H41 V32 H36 Z" fill="${IRON}"/>
    </g>`,
  // ornate brass key: three-lobed bow, collar, long shank, notched bit
  'key-brass': `
    <g transform="rotate(-40 24 24)" stroke="${OUTLINE}" stroke-width="2.3" stroke-linejoin="round">
      <circle cx="9" cy="17" r="5.5" fill="${BRASS}"/>
      <circle cx="9" cy="31" r="5.5" fill="${BRASS}"/>
      <circle cx="4.5" cy="24" r="5.5" fill="${BRASS}"/>
      <circle cx="11" cy="24" r="7" fill="${BRASS_LIGHT}"/>
      <circle cx="11" cy="24" r="2.6" fill="#fff8e6"/>
      <rect x="18" y="20" width="4" height="8" fill="${BRASS}"/>
      <path d="M22 22 H46 V26 H22 Z" fill="${BRASS_LIGHT}"/>
      <path d="M36 26 H46 V35 H43 V31 H40 V35 H36 Z" fill="${BRASS}"/>
    </g>`,
};

function gearPath(cx: number, cy: number, r: number, inner: number, teeth: number): string {
  const n = teeth * 4;
  const pts: string[] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 - Math.PI / 2 + Math.PI / n;
    const rr = i % 4 < 2 ? r : inner;
    pts.push(`${(cx + Math.cos(a) * rr).toFixed(2)} ${(cy + Math.sin(a) * rr).toFixed(2)}`);
  }
  return `M${pts.join(' L')} Z`;
}

/** Known icon names. */
export const ITEM_ICONS = Object.keys(ICONS);

/** SVG markup of an icon (unknown names give a neutral question mark). */
export function itemIconMarkup(icon: string): string {
  const body =
    ICONS[icon] ??
    `<circle cx="24" cy="24" r="18" fill="#e8d9b8" stroke="${OUTLINE}" stroke-width="2.5"/>
     <text x="24" y="31" font-size="22" font-weight="bold" text-anchor="middle" fill="${OUTLINE}">?</text>`;
  return `<svg xmlns="${SVG_NS}" viewBox="0 0 48 48" width="40" height="40" aria-hidden="true">${body}</svg>`;
}

/**
 * The inventory slot's icon: an <img> of the generated artwork (alt = the item's name) when the
 * manifest has one, otherwise the inline SVG drawing. Requires a DOM.
 */
export function itemIcon(icon: string, name: string, manifest: ArtManifest = artManifest()): Element {
  const url = manifest.items[icon];
  if (url) {
    const img = document.createElement('img');
    img.src = url;
    img.alt = name;
    img.width = 256;
    img.height = 256;
    img.decoding = 'async';
    img.draggable = false;
    img.className = 'esc-item-img';
    img.setAttribute('data-icon', icon);
    return img;
  }
  return itemSvg(icon);
}

/** The inline SVG drawing of an icon. Requires a DOM. */
export function itemSvg(icon: string): SVGElement {
  const tpl = document.createElement('template');
  tpl.innerHTML = itemIconMarkup(icon).trim();
  const el = tpl.content.firstElementChild as SVGElement;
  el.setAttribute('data-icon', icon);
  return el;
}

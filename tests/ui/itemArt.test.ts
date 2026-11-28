// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { t } from '../../src/i18n';
import { watchmaker } from '../../src/levels/watchmaker';
import type { ArtManifest } from '../../src/scene/art';
import { itemIcon } from '../../src/scene/itemIcons';
import { mountInventory } from '../../src/ui/inventory';
import { makeGame, must } from './helpers';

const manifest: ArtManifest = { items: { 'key-small': 'art/item-key-small.png' }, paintings: {}, textures: {}, images: {} };

let root: HTMLElement;
beforeEach(() => {
  root = document.createElement('div');
  document.body.appendChild(root);
});
afterEach(() => root.remove());

describe('inventory icons from the art manifest', () => {
  it('an item with a generated image shows it as an <img> named after the item', () => {
    const el = itemIcon('key-small', 'Mały klucz', manifest);
    expect(el.tagName).toBe('IMG');
    expect(el.getAttribute('src')).toBe('art/item-key-small.png'); // relative: works under a sub-path
    expect(el.getAttribute('alt')).toBe('Mały klucz');
  });

  it('an item without one keeps its SVG drawing', () => {
    const el = itemIcon('key-brass', 'Mosiężny klucz', manifest);
    expect(el.tagName.toLowerCase()).toBe('svg');
    expect(el.getAttribute('data-icon')).toBe('key-brass');
  });

  it('the inventory passes the translated item name, so the image alt is the shown name', () => {
    const { game } = makeGame();
    mountInventory(root, { game, items: watchmaker.items, iconFor: (icon, name) => itemIcon(icon, name, manifest) });
    game.dispatch({ type: 'tap', node: 'coat' });
    const img = must(root, '[data-item="small-key"] img');
    expect(img.getAttribute('alt')).toBe(t('item.small-key'));
    expect(img.classList.contains('esc-item-img')).toBe(true);
  });
});

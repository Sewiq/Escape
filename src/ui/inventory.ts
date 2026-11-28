import type { Game } from '../app/game';
import type { Id, ItemDef } from '../engine/types';
import { t } from '../i18n';
import { button, el } from './dom';
import type { Mounted } from './types';

export const INVENTORY_SLOTS = 5;

export interface InventoryDeps {
  game: Game;
  items: ItemDef[];
  /** Real item icons (another module draws them), given the icon id and the item's shown name; null → the name as text. */
  iconFor?: (icon: string, name: string) => Element | null;
}

export function mountInventory(root: HTMLElement, deps: InventoryDeps): Mounted {
  const { game } = deps;
  const byId = new Map(deps.items.map((i) => [i.id, i]));
  const bar = el('div', { class: 'esc-inv', 'data-ui': 'inventory', role: 'toolbar', 'aria-label': t('ui.inventory') });
  const tray = el('div', { class: 'esc-inv-tray' });
  bar.append(tray);

  // Icons are cached per item so re-renders don't rebuild SVGs.
  const iconCache = new Map<Id, Element | null>();
  const iconOf = (item: ItemDef): Element | null => {
    if (!iconCache.has(item.id)) iconCache.set(item.id, deps.iconFor?.(item.icon, t(item.name)) ?? null);
    return iconCache.get(item.id) ?? null;
  };

  function render(): void {
    const { inventory, selected } = game.getState();
    const count = Math.max(INVENTORY_SLOTS, inventory.length);
    const slots: HTMLElement[] = [];
    for (let i = 0; i < count; i++) {
      const id = inventory[i];
      const item = id === undefined ? undefined : byId.get(id);
      if (id === undefined) {
        slots.push(el('div', { class: 'esc-slot is-empty', 'data-ui': 'slot', 'aria-hidden': 'true' }));
        continue;
      }
      const name = item ? t(item.name) : id;
      const icon = item ? iconOf(item) : null;
      const isSel = selected === id;
      slots.push(
        button(
          {
            class: `esc-slot${isSel ? ' is-selected' : ''}`,
            'data-ui': 'slot',
            'data-item': id,
            'aria-pressed': isSel ? 'true' : 'false',
            'aria-label': name,
            title: name,
          },
          [icon ? el('span', { class: 'esc-slot-icon' }, [icon]) : el('span', { class: 'esc-slot-name', text: name })],
          () => game.dispatch({ type: 'select', item: game.getState().selected === id ? null : id }),
        ),
      );
    }
    tray.replaceChildren(...slots);
  }

  render();
  const off = game.subscribe(() => render());
  root.append(bar);
  return {
    destroy() {
      off();
      bar.remove();
    },
  };
}

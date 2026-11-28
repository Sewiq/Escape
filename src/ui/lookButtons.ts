import type { LookDir, SceneController } from '../scene/api';
import { t } from '../i18n';
import { button, icons } from './dom';
import type { Mounted } from './types';

export const LOOK_STEP_DEG = 35;

export interface LookButtonsDeps {
  scene: SceneController;
}

/** Edge chevrons that turn the room view; hidden in close-ups, disabled at the end of the range. */
export function mountLookButtons(root: HTMLElement, deps: LookButtonsDeps): Mounted {
  const { scene } = deps;
  let alive = true;

  const make = (dir: LookDir) =>
    button(
      { class: `esc-look esc-look-${dir}`, 'data-ui': dir === 'left' ? 'look-left' : 'look-right',
        'aria-label': t(dir === 'left' ? 'ui.lookLeft' : 'ui.lookRight') },
      [dir === 'left' ? icons.back() : icons.forward()],
      () => {
        if (scene.canLook(dir)) scene.look(dir === 'left' ? LOOK_STEP_DEG : -LOOK_STEP_DEG);
      },
    );
  const left = make('left');
  const right = make('right');

  const render = (): void => {
    const zoomed = scene.getNav().focus.length > 0;
    left.hidden = zoomed;
    right.hidden = zoomed;
    left.disabled = !scene.canLook('left');
    right.disabled = !scene.canLook('right');
  };
  // SceneController has no unsubscribe, so the listeners check `alive`.
  scene.onNavChange(() => alive && render());
  scene.onLookChange(() => alive && render());
  render();

  root.append(left, right);
  return {
    destroy() {
      alive = false;
      left.remove();
      right.remove();
    },
  };
}

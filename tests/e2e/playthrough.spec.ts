import { test as base, expect, type Page } from '@playwright/test';
import type { Game } from '../../src/app/game';
import type { SceneController, ScreenRect } from '../../src/scene/api';

declare global {
  interface Window {
    __escape: { game: Game; scene: SceneController };
  }
}

// Every test fails on an uncaught page error.
const test = base.extend<{ pageErrors: string[] }>({
  pageErrors: [
    async ({ page }, use) => {
      const errors: string[] = [];
      page.on('pageerror', (e) => errors.push(e.message));
      await use(errors);
      expect(errors).toEqual([]);
    },
    { auto: true },
  ],
});

const ui = (page: Page, name: string) => page.locator(`[data-ui="${name}"]`);
const item = (page: Page, id: string) => page.locator(`[data-item="${id}"]`);

async function start(page: Page): Promise<void> {
  await page.goto('/?debug');
  await page.getByRole('button', { name: 'Zacznij grę' }).tap();
  await expect(ui(page, 'hud')).toBeVisible();
  await waitIdle(page);
}

/** Waits until the scene renders no frames for a while and no room fade is running. */
async function waitIdle(page: Page): Promise<void> {
  await page.waitForFunction(
    () =>
      new Promise<boolean>((resolve) => {
        const { scene } = window.__escape;
        const canvas = document.querySelector('#scene') as HTMLCanvasElement;
        const settled = () => getComputedStyle(canvas).opacity === '1';
        const frames = scene.frameCount();
        const was = settled();
        setTimeout(() => resolve(was && settled() && scene.frameCount() === frames), 250);
      }),
    undefined,
    { timeout: 10_000 },
  );
}

const rectNow = (page: Page, id: string) =>
  page.evaluate((nodeId) => window.__escape.scene.screenRect(nodeId), id);

/** The target's screen rect once the camera has stopped (same rect twice, 200 ms apart). */
async function rectOf(page: Page, id: string): Promise<ScreenRect | null> {
  let prev = await rectNow(page, id);
  for (let i = 0; i < 50; i++) {
    await page.waitForTimeout(200);
    const next = await rectNow(page, id);
    if (JSON.stringify(next) === JSON.stringify(prev)) return next;
    prev = next;
  }
  throw new Error(`${id}: camera does not settle`);
}

/** True when the rect's centre lies in the open middle of the screen (not under HUD, chevrons or inventory). */
function inOpenArea(page: Page, r: ScreenRect | null): boolean {
  const vp = page.viewportSize();
  if (!r || !vp) return false;
  const cx = r.x + r.w / 2;
  const cy = r.y + r.h / 2;
  return cx > 56 && cx < vp.width - 56 && cy > 80 && cy < vp.height - 110;
}

/**
 * Real touch on a node or part: like a player, turns the view with the look-around chevrons
 * until the target sits in the open middle of the screen, then taps its centre.
 */
async function tapNode(page: Page, id: string, prefer: 'left' | 'right' = 'right'): Promise<void> {
  await waitIdle(page);
  let r: ScreenRect | null = await rectOf(page, id);
  const tried = new Set<string>();
  while (!inOpenArea(page, r)) {
    const vp = page.viewportSize()!;
    const dir = r ? (r.x + r.w / 2 > vp.width / 2 ? 'right' : 'left') : prefer;
    const chevron = ui(page, dir === 'left' ? 'look-left' : 'look-right');
    const key = `${dir}:${JSON.stringify(r)}`;
    if (tried.has(key) || !(await chevron.isVisible()) || (await chevron.isDisabled())) {
      throw new Error(`${id} cannot be brought into view (rect ${JSON.stringify(r)})`);
    }
    tried.add(key);
    await chevron.tap();
    await waitIdle(page);
    r = await rectOf(page, id);
  }
  const hit = r!;
  await page.touchscreen.tap(hit.x + hit.w / 2, hit.y + hit.h / 2);
  await waitIdle(page);
}

async function tapBack(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Wróć' }).tap();
  await waitIdle(page);
}

async function solveCodePad(page: Page, code: string): Promise<void> {
  await expect(ui(page, 'code-pad')).toBeVisible();
  for (const [i, ch] of [...code].entries()) {
    for (let n = 0; n < Number(ch); n++) await page.locator(`[data-wheel="${i}"] [data-ui="up"]`).tap();
    await expect(page.locator(`[data-wheel="${i}"] [data-ui="digit"]`)).toHaveText(ch);
  }
  await ui(page, 'confirm').tap();
  await expect(ui(page, 'code-pad')).toBeHidden();
}

async function solveDialPad(page: Page): Promise<void> {
  await expect(ui(page, 'dial-pad')).toBeVisible();
  for (let i = 0; i < 4; i++) await ui(page, 'h+1').tap();
  for (let i = 0; i < 7; i++) await ui(page, 'm+5').tap();
  await expect(ui(page, 'readout')).toHaveText('4:35');
  await ui(page, 'confirm').tap();
  await expect(ui(page, 'dial-pad')).toBeHidden();
}

const room = (page: Page) => page.evaluate(() => window.__escape.game.getState().room);

async function solveByHook(page: Page): Promise<void> {
  await page.evaluate(() => {
    const { game } = window.__escape;
    for (const a of game.level.solution) game.dispatch(a);
  });
}

test('real taps: take the key from the coat and open the dresser', async ({ page }) => {
  await start(page);
  await tapNode(page, 'coat'); // close-up
  await tapNode(page, 'coat'); // take
  await expect(item(page, 'small-key')).toBeVisible();
  await tapBack(page);
  await item(page, 'small-key').tap();
  await expect(item(page, 'small-key')).toHaveAttribute('aria-pressed', 'true');
  await tapNode(page, 'dresser');
  await tapNode(page, 'dresser');
  await expect(item(page, 'clock-hand')).toBeVisible();
});

test('complete playthrough with real touch input only', async ({ page }) => {
  await start(page);

  // Hall: key from the coat, clock hand from the dresser.
  await tapNode(page, 'coat');
  await tapNode(page, 'coat');
  await tapBack(page);
  await item(page, 'small-key').tap();
  await tapNode(page, 'dresser');
  await tapNode(page, 'dresser');
  await expect(item(page, 'clock-hand')).toBeVisible();
  await tapBack(page);

  // Code lock on the right wall, then the study door.
  await tapNode(page, 'study-lock');
  await solveCodePad(page, '352');
  await tapNode(page, 'door-study');
  await expect.poll(() => room(page)).toBe('study');

  // Study: books in the rug's order give the gear.
  await tapNode(page, 'bookshelf');
  for (const book of ['blue', 'red', 'yellow', 'green']) await tapNode(page, book);
  await expect(item(page, 'gear')).toBeVisible();
  await tapBack(page);

  // Wall clock: fit the hand, set 4:35, get the workshop key.
  await item(page, 'clock-hand').tap();
  await tapNode(page, 'wall-clock-mount'); // close-up
  await tapNode(page, 'wall-clock-mount'); // fit the hand
  await expect(item(page, 'clock-hand')).toHaveCount(0);
  await tapNode(page, 'wall-clock-mount'); // the dial
  await solveDialPad(page);
  await expect(item(page, 'workshop-key')).toBeVisible();
  await tapBack(page);

  // Workshop door on the right: unlock, then walk through.
  await item(page, 'workshop-key').tap();
  await tapNode(page, 'door-workshop');
  await tapNode(page, 'door-workshop');
  await expect.poll(() => room(page)).toBe('workshop');

  // Machine: insert the gear, pull levers C, A, B.
  await item(page, 'gear').tap();
  await tapNode(page, 'machine-gear');
  await tapNode(page, 'machine-gear');
  for (const lever of ['c', 'a', 'b']) await tapNode(page, lever);
  await expect(item(page, 'brass-key')).toBeVisible();
  await tapBack(page);

  // Back through the study to the hall and out.
  await tapNode(page, 'door-study-w', 'left');
  await expect.poll(() => room(page)).toBe('study');
  await tapNode(page, 'door-hall-s', 'left');
  await expect.poll(() => room(page)).toBe('hall');
  await item(page, 'brass-key').tap();
  await tapNode(page, 'door-exit');

  const end = ui(page, 'end-screen');
  await expect(end).toBeVisible();
  await expect(end).toContainText('Udało się!');
  await expect(end).toContainText('Podpowiedzi: 0');
});

test('full solution through the debug hook shows the end screen with time and hints', async ({ page }) => {
  await start(page);
  await solveByHook(page);
  const end = ui(page, 'end-screen');
  await expect(end).toBeVisible();
  await expect(page.getByText(/Udało się/)).toBeVisible();
  await expect(end).toContainText(/Czas: \d\d:\d\d/);
  await expect(end).toContainText('Podpowiedzi: 0');
  await ui(page, 'replay').tap();
  await expect(end).toBeHidden();
  await expect(ui(page, 'time')).toHaveText(/00:0\d/);
  await expect.poll(() => room(page)).toBe('hall');
});

test('reload offers Continue and restores inventory and room', async ({ page }) => {
  await start(page);
  await page.evaluate(() => {
    const { game } = window.__escape;
    // Up to and including walking into the study.
    for (const a of game.level.solution.slice(0, 5)) game.dispatch(a);
  });
  await expect.poll(() => room(page)).toBe('study');
  await page.reload();
  await expect(ui(page, 'start')).toHaveCount(0);
  await ui(page, 'continue').tap();
  await expect(item(page, 'clock-hand')).toBeVisible();
  await expect(item(page, 'small-key')).toHaveCount(0); // used on the dresser
  expect(await room(page)).toBe('study');
  expect(await page.evaluate(() => window.__escape.scene.getNav().room)).toBe('study');
  await waitIdle(page);
  expect(await rectOf(page, 'bookshelf')).not.toBeNull();
});

test('a save that does not fit the level is dropped and the game is still playable', async ({ page }) => {
  await page.addInitScript(() => {
    if (sessionStorage.getItem('planted')) return;
    sessionStorage.setItem('planted', '1');
    localStorage.setItem('escape.save.watchmaker', JSON.stringify({
      version: 1,
      elapsedMs: 5000,
      state: {
        levelId: 'watchmaker', room: 'attic', inventory: [], selected: null, solved: [],
        sequence: {}, hintLevel: {}, hintsUsed: 0, escaped: false,
      },
    }));
  });
  await page.goto('/?debug');
  await expect(ui(page, 'continue')).toHaveCount(0);
  await page.getByRole('button', { name: 'Zacznij grę' }).tap();
  await expect(ui(page, 'hud')).toBeVisible();
  await waitIdle(page);
  expect(await room(page)).toBe('hall');
  await tapNode(page, 'coat');
  await tapNode(page, 'coat');
  await expect(item(page, 'small-key')).toBeVisible();
});

test('every visible button in every overlay state is at least 44x44 px', async ({ page }) => {
  const small: string[] = [];
  const check = async (state: string) => {
    const found = await page.evaluate(() =>
      [...document.querySelectorAll<HTMLElement>('#app button')]
        .filter((b) => {
          const r = b.getBoundingClientRect();
          const cs = getComputedStyle(b);
          return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none';
        })
        .map((b) => {
          const r = b.getBoundingClientRect();
          return { name: b.dataset['ui'] ?? b.dataset['item'] ?? b.textContent ?? '?', w: r.width, h: r.height };
        }),
    );
    expect(found.length, `${state}: no buttons found`).toBeGreaterThan(0);
    for (const b of found) if (b.w < 44 || b.h < 44) small.push(`${state}: ${b.name} ${b.w}x${b.h}`);
  };

  await page.goto('/?debug');
  await check('menu');
  await page.getByRole('button', { name: 'Zacznij grę' }).tap();
  await waitIdle(page);
  await check('room');
  await tapNode(page, 'coat');
  await check('close-up');
  await tapNode(page, 'coat');
  await check('inventory with item');
  await tapBack(page);
  await ui(page, 'hint').tap();
  await expect(ui(page, 'hint-panel')).toBeVisible();
  await check('hint panel');
  await ui(page, 'close').tap();
  await tapNode(page, 'study-lock');
  await expect(ui(page, 'code-pad')).toBeVisible();
  await check('code pad');
  await ui(page, 'close').tap();
  await page.evaluate(() => {
    const { game } = window.__escape;
    for (const a of game.level.solution.slice(1, 11)) game.dispatch(a); // into the study, hand fitted
  });
  await expect.poll(() => room(page)).toBe('study');
  await tapNode(page, 'wall-clock-mount');
  await tapNode(page, 'wall-clock-mount');
  await expect(ui(page, 'dial-pad')).toBeVisible();
  await check('dial pad');
  await page.reload();
  await check('menu with save');
  await ui(page, 'restart').tap();
  await expect(ui(page, 'confirm-restart')).toBeVisible();
  await check('restart confirmation');
  await ui(page, 'confirm-restart').tap();
  await waitIdle(page);
  await solveByHook(page);
  await expect(ui(page, 'end-screen')).toBeVisible();
  await check('end screen');
  expect(small).toEqual([]);
});

test('the hint button shows a hint and the end screen counts it', async ({ page }) => {
  await start(page);
  await ui(page, 'hint').tap();
  await expect(ui(page, 'hint-panel')).toBeVisible();
  await expect(ui(page, 'hint-text')).toHaveText(/Zacznij od przedpokoju/);
  await expect(ui(page, 'hint-step')).toHaveText('1/3');
  await ui(page, 'close').tap();
  await expect(ui(page, 'hint-panel')).toBeHidden();
  await solveByHook(page);
  await expect(ui(page, 'end-screen')).toContainText('Podpowiedzi: 1');
});

test('without WebGL the page explains it and mounts no game UI', async ({ page }) => {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, ...rest: unknown[]) {
      if (type.startsWith('webgl')) return null;
      return (original as (...a: unknown[]) => unknown).call(this, type, ...rest);
    } as typeof original;
  });
  await page.goto('/?debug');
  await expect(page.getByRole('alert')).toContainText('WebGL');
  await expect(page.locator('[data-ui]')).toHaveCount(0);
});

test('a lost GL context shows a short notice and the scene comes back after restore', async ({ page }) => {
  await start(page);
  await page.evaluate(() => {
    const canvas = document.querySelector('#scene') as HTMLCanvasElement;
    const gl = (canvas.getContext('webgl2') ?? canvas.getContext('webgl')) as WebGLRenderingContext;
    const ext = gl.getExtension('WEBGL_lose_context')!;
    (window as unknown as { __lose: WEBGL_lose_context }).__lose = ext;
    ext.loseContext();
  });
  const notice = page.getByRole('alert').filter({ hasText: 'Chwila… przywracam obraz.' });
  await expect(notice).toBeVisible();
  await expect(page.getByText(/WebGL/)).toHaveCount(0);
  const before = await page.evaluate(() => window.__escape.scene.frameCount());
  await page.evaluate(() => (window as unknown as { __lose: WEBGL_lose_context }).__lose.restoreContext());
  await expect(notice).toBeHidden();
  await expect.poll(() => page.evaluate(() => window.__escape.scene.frameCount())).toBeGreaterThan(before);
  await waitIdle(page);
  expect(await rectOf(page, 'coat')).not.toBeNull();
});

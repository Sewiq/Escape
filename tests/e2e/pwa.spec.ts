import { test as base, expect, type Page } from '@playwright/test';
import type { Game } from '../../src/app/game';
import type { SceneController } from '../../src/scene/api';
import { ART } from '../../src/art-manifest';

// Runs against the production build: npm run e2e:pwa (playwright.pwa.config.ts).
// The same dist/, served only under a sub-path by scripts/serve-dist.mjs (port set in that config).
const SUB_URL = 'http://127.0.0.1:4184/sub/path/';

declare global {
  interface Window {
    __escape: { game: Game; scene: SceneController };
  }
}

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

const menu = (page: Page) => page.locator('[data-ui="start"], [data-ui="continue"]').first();

/** Waits until a service worker controls the page (precache done, clientsClaim applied). */
async function waitForServiceWorker(page: Page): Promise<void> {
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
    if (navigator.serviceWorker.controller) return;
    await new Promise<void>((done) =>
      navigator.serviceWorker.addEventListener('controllerchange', () => done(), { once: true }),
    );
  });
}

test('manifest is served with portrait orientation and its icons resolve', async ({ page, request }) => {
  await page.goto('./');
  const href = await page.locator('link[rel="manifest"]').getAttribute('href');
  expect(href).toBeTruthy();
  const manifestUrl = new URL(href!, page.url()).href;
  const res = await request.get(manifestUrl);
  expect(res.status()).toBe(200);
  const manifest = (await res.json()) as {
    name: string;
    orientation: string;
    display: string;
    start_url: string;
    scope: string;
    icons: { src: string; sizes: string; purpose?: string }[];
  };
  expect(manifest).toMatchObject({ name: 'Escape', orientation: 'portrait', display: 'standalone', start_url: './', scope: './' });
  expect(manifest.icons.map((i) => `${i.sizes}:${i.purpose ?? 'any'}`).sort()).toEqual(
    ['192x192:any', '512x512:any', '512x512:maskable'].sort(),
  );
  for (const icon of manifest.icons) {
    const r = await request.get(new URL(icon.src, manifestUrl).href);
    expect(r.status(), icon.src).toBe(200);
    expect(r.headers()['content-type']).toContain('image/png');
  }
  const touchIcon = await page.locator('link[rel="apple-touch-icon"]').getAttribute('href');
  expect((await request.get(new URL(touchIcon!, page.url()).href)).status()).toBe(200);
  const favicon = await page.locator('link[rel="icon"]').getAttribute('href');
  const fav = await request.get(new URL(favicon!, page.url()).href);
  expect(fav.status()).toBe(200);
  expect(fav.headers()['content-type']).toContain('image/png');
});

test('after the first visit the game starts offline', async ({ page, context }) => {
  await page.goto('./');
  await expect(menu(page)).toBeVisible();
  await waitForServiceWorker(page);
  await context.setOffline(true);
  await page.reload();
  await expect(menu(page)).toBeVisible();
  await context.setOffline(false);
});

test.describe('landscape phone', () => {
  test.use({ viewport: { width: 844, height: 390 } });

  test('shows the rotate notice', async ({ page }) => {
    await page.goto('./');
    const notice = page.locator('[data-ui="rotate"]');
    await expect(notice).toBeVisible();
    await expect(notice).toContainText('Obróć telefon pionowo, żeby grać dalej.');
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(notice).toBeHidden();
    await expect(menu(page)).toBeVisible();
  });
});

test('the built game works from a hosting sub-path', async ({ page }) => {
  const bad: string[] = [];
  page.on('response', (r) => {
    if (r.status() >= 400) bad.push(`${r.status()} ${r.url()}`);
  });
  page.on('requestfailed', (r) => bad.push(`failed ${r.url()}`));
  await page.goto(SUB_URL);
  await expect(menu(page)).toBeVisible();
  await waitForServiceWorker(page);
  const scope = await page.evaluate(async () => (await navigator.serviceWorker.ready).scope);
  expect(scope).toBe(SUB_URL);
  expect(bad).toEqual([]);
});

test('from the sub-path the game also starts offline', async ({ page, context }) => {
  await page.goto(SUB_URL);
  await expect(menu(page)).toBeVisible();
  await waitForServiceWorker(page);
  await context.setOffline(true);
  await page.reload();
  await expect(menu(page)).toBeVisible();
  expect(page.url()).toBe(SUB_URL);
  // the menu artwork comes from the precache too
  const bg = page.locator('.esc-menu-bg');
  await expect.poll(() => bg.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth)).toBe(768);
  expect(await page.evaluate(() => navigator.serviceWorker.controller !== null)).toBe(true);
  await context.setOffline(false);
});

test('the generated artwork is precached and loads offline from the sub-path', async ({ page, context }) => {
  const urls = Object.values(ART).flatMap((group) => Object.values(group) as string[]);
  expect(urls.length).toBeGreaterThan(0);
  await page.goto(SUB_URL);
  await expect(menu(page)).toBeVisible();
  await waitForServiceWorker(page);
  await context.setOffline(true);
  const sizes = await page.evaluate(
    (list) => Promise.all(list.map(async (u) => (await fetch(u)).ok && (await (await fetch(u)).blob()).size)),
    urls,
  );
  for (const [i, size] of sizes.entries()) expect(size, urls[i]).toBeGreaterThan(1000);
  await context.setOffline(false);
});

test('an idle scene renders no frames', async ({ page }) => {
  await page.goto('./?debug');
  await page.getByRole('button', { name: 'Zacznij grę' }).tap();
  await expect(page.locator('[data-ui="hud"]')).toBeVisible();
  await page.locator('[data-ui="look-right"]').tap(); // last interaction: starts a camera move
  await page.waitForTimeout(2_000);
  const before = await page.evaluate(() => window.__escape.scene.frameCount());
  expect(before).toBeGreaterThan(0);
  await page.waitForTimeout(1_000);
  expect(await page.evaluate(() => window.__escape.scene.frameCount())).toBe(before);
});

import { existsSync } from 'node:fs';
import { chromium, defineConfig, devices, webkit } from '@playwright/test';

const PORT = 5180;

// Only Chromium is installed in this environment; never run `playwright install`.
// If Playwright cannot find its own Chromium, fall back to the preinstalled one.
const chromiumPath = existsSync(chromium.executablePath()) ? undefined : '/opt/pw-browsers/chromium';
// The WebKit project is defined but runs nothing when WebKit is missing (known, documented deviation).
const hasWebkit = existsSync(webkit.executablePath());

export default defineConfig({
  testDir: 'tests/e2e',
  testIgnore: 'pwa.spec.ts', // production-build checks: npm run e2e:pwa (playwright.pwa.config.ts)
  timeout: 120_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: 'list',
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: 'off',
  },
  webServer: {
    command: `npm run dev -- --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: true,
    // Let Vite exit cleanly: a killed dev server leaves a lock that blocks the next start.
    gracefulShutdown: { signal: 'SIGINT', timeout: 5_000 },
    timeout: 60_000,
  },
  projects: [
    {
      name: 'mobile-chromium',
      use: { ...devices['Pixel 7'], launchOptions: chromiumPath ? { executablePath: chromiumPath } : {} },
    },
    {
      name: 'mobile-webkit',
      use: { ...devices['iPhone 14'] },
      ...(hasWebkit ? {} : { testIgnore: /.*/ }),
    },
  ],
});

import { existsSync } from 'node:fs';
import { chromium, defineConfig, devices } from '@playwright/test';

// PWA checks run against the production build (service worker, manifest, precache), served by
// `vite preview`. Only Chromium is available here; never run `playwright install`.
const PORT = 4183;
const SUB_PORT = 4184; // dist served under a sub-path, see scripts/serve-dist.mjs
const SUB_URL = `http://127.0.0.1:${SUB_PORT}/sub/path/`; // tests/e2e/pwa.spec.ts uses the same URL
const chromiumPath = existsSync(chromium.executablePath()) ? undefined : '/opt/pw-browsers/chromium';

export default defineConfig({
  testDir: 'tests/e2e',
  testMatch: 'pwa.spec.ts',
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: 'list',
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: 'off',
    serviceWorkers: 'allow',
  },
  webServer: [
    {
      command: `npm run build && npx vite preview --port ${PORT} --strictPort`,
      url: `http://localhost:${PORT}`,
      reuseExistingServer: false,
      timeout: 120_000,
    },
    {
      // Starts alongside the build; ready once dist/ has an index.html (404 until then).
      command: `node scripts/serve-dist.mjs ${SUB_PORT} /sub/path/`,
      url: SUB_URL,
      reuseExistingServer: false,
      timeout: 120_000,
    },
  ],
  projects: [
    {
      name: 'pwa-chromium',
      use: { ...devices['Pixel 7'], launchOptions: chromiumPath ? { executablePath: chromiumPath } : {} },
    },
  ],
});

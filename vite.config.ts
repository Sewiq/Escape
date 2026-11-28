import { VitePWA } from 'vite-plugin-pwa';
import { defineConfig } from 'vitest/config';

// Warm dark wood from the game's palette (src/scene/palette.ts `shadow`).
const WOOD_DARK = '#2a1c12';

export default defineConfig({
  base: './',
  plugins: [
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: false, // src/app/pwa.ts registers the worker
      workbox: {
        // Includes public/art/* (generated artwork, npm run art), so it works offline too.
        // Whole precache ≈ 2.0 MB, of which the artwork ≈ 0.46 MB.
        globPatterns: ['**/*.{js,css,html,svg,png,jpg,ico,webmanifest,woff2}', 'art/*.{png,jpg}'],
        navigateFallback: 'index.html',
        // Scoped to this registration: workbox-precaching (utils/deleteOutdatedCaches.js) only deletes
        // caches whose name contains "-precache-" AND self.registration.scope, so sibling sites on the
        // same origin (other /<repo>/ paths) keep their precaches.
        cleanupOutdatedCaches: true,
        clientsClaim: true, // the first visit is already controlled, so it works offline right away
        skipWaiting: true,
      },
      manifest: {
        name: 'Escape',
        short_name: 'Escape',
        description: 'Escape room 3D na telefon: „Dom zegarmistrza".',
        lang: 'pl',
        display: 'standalone',
        orientation: 'portrait',
        start_url: './',
        scope: './',
        background_color: WOOD_DARK,
        theme_color: WOOD_DARK,
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
  test: {
    include: ['tests/**/*.test.ts'],
  },
});

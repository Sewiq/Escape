// Renders the app icons (PNG) from the owner's artwork art/icon.png with the preinstalled
// Playwright Chromium (canvas drawing, no extra dependencies).
// Usage: npm run icons   (never run `playwright install`; Chromium is already present)
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const repo = join(dirname(fileURLToPath(import.meta.url)), '..');
const pub = join(repo, 'public');
const source = `data:image/png;base64,${readFileSync(join(repo, 'art', 'icon.png')).toString('base64')}`;

// Background behind the shrunk motif of the maskable icon: the artwork's dark wood.
const BACKDROP = '#3a2414';

// size: output pixels. scale < 1 shrinks the motif and fades its square edge into the backdrop, so
// the whole brass disc stays inside the 80 % circle that launchers keep of a maskable icon.
const targets = [
  { file: 'icon-192.png', size: 192, scale: 1 },
  { file: 'icon-512.png', size: 512, scale: 1 },
  { file: 'apple-touch-icon.png', size: 180, scale: 1 },
  { file: 'icon-maskable-512.png', size: 512, scale: 0.8 },
  { file: 'favicon-64.png', size: 64, scale: 1 },
];

const executablePath = existsSync(chromium.executablePath()) ? undefined : '/opt/pw-browsers/chromium';
const browser = await chromium.launch(executablePath ? { executablePath } : {});
try {
  const page = await browser.newPage();
  await page.setContent('<!doctype html><body></body>');
  for (const { file, size, scale } of targets) {
    const dataUrl = await page.evaluate(
      async ({ source, size, scale, backdrop }) => {
        const img = new Image();
        img.src = source;
        await img.decode();
        const c = document.createElement('canvas');
        c.width = size;
        c.height = size;
        const ctx = c.getContext('2d');
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        // Downscale in halving steps: one big jump from 1024 px aliases the thin dial ticks.
        let src = img;
        let w = img.width;
        while (w / 2 >= size * scale) {
          w = Math.round(w / 2);
          const step = document.createElement('canvas');
          step.width = w;
          step.height = w;
          const sctx = step.getContext('2d');
          sctx.imageSmoothingQuality = 'high';
          sctx.drawImage(src, 0, 0, w, w);
          src = step;
        }
        const d = size * scale;
        const o = (size - d) / 2;
        ctx.drawImage(src, o, o, d, d);
        if (scale < 1) {
          // fade the shrunk square artwork out in a circle, then fill the rest with the backdrop
          const r = size / 2;
          const fade = ctx.createRadialGradient(r, r, d * 0.4, r, r, d * 0.5);
          fade.addColorStop(0, 'rgba(0,0,0,1)');
          fade.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.globalCompositeOperation = 'destination-in';
          ctx.fillStyle = fade;
          ctx.fillRect(0, 0, size, size);
          ctx.globalCompositeOperation = 'destination-over';
          ctx.fillStyle = backdrop;
          ctx.fillRect(0, 0, size, size);
        }
        return c.toDataURL('image/png');
      },
      { source, size, scale, backdrop: BACKDROP },
    );
    writeFileSync(join(pub, file), Buffer.from(dataUrl.split(',')[1], 'base64'));
    console.log(`wrote public/${file}`);
  }
} finally {
  await browser.close();
}

// Renders the start-menu background public/menu-bg.jpg from art/workshop-dark.jpg (owner-supplied
// artwork, 2000×1116) with the preinstalled Playwright Chromium: a portrait crop (about 9:19.5,
// a phone screen) centred on the machine and the lamp, at the source's own resolution.
// Usage: node scripts/make-art.mjs   (never run `playwright install`; Chromium is already present)
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const repo = join(dirname(fileURLToPath(import.meta.url)), '..');
const source = `data:image/jpeg;base64,${readFileSync(join(repo, 'art', 'workshop-dark.jpg')).toString('base64')}`;

const CENTER_X = 1450; // between the lamp (x ≈ 1400) and the machine (x ≈ 1215–1700)
const ASPECT = 9 / 19.5;
const MAX_W = 1080;
const MAX_BYTES = 250 * 1024;

const executablePath = existsSync(chromium.executablePath()) ? undefined : '/opt/pw-browsers/chromium';
const browser = await chromium.launch(executablePath ? { executablePath } : {});
try {
  const page = await browser.newPage();
  await page.setContent('<!doctype html><body></body>');
  let quality = 0.86;
  for (;;) {
    const { dataUrl, w, h } = await page.evaluate(
      async ({ source, CENTER_X, ASPECT, MAX_W, quality }) => {
        const img = new Image();
        img.src = source;
        await img.decode();
        const sh = img.height;
        const sw = Math.round(sh * ASPECT);
        const sx = Math.min(img.width - sw, Math.max(0, Math.round(CENTER_X - sw / 2)));
        const w = Math.min(MAX_W, sw);
        const h = Math.round((w / sw) * sh);
        const c = document.createElement('canvas');
        c.width = w;
        c.height = h;
        const ctx = c.getContext('2d');
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(img, sx, 0, sw, sh, 0, 0, w, h);
        return { dataUrl: c.toDataURL('image/jpeg', quality), w, h };
      },
      { source, CENTER_X, ASPECT, MAX_W, quality },
    );
    const bytes = Buffer.from(dataUrl.split(',')[1], 'base64');
    if (bytes.length < MAX_BYTES || quality < 0.5) {
      writeFileSync(join(repo, 'public', 'menu-bg.jpg'), bytes);
      console.log(`wrote public/menu-bg.jpg ${w}×${h}, ${Math.round(bytes.length / 1024)} KB, quality ${quality.toFixed(2)}`);
      break;
    }
    quality -= 0.06;
  }
} finally {
  await browser.close();
}

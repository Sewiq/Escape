// Renders the PWA icons and the favicon (PNG) from art/icon-source.jpg (owner-supplied artwork,
// 2000×2000, a brass clock-face disc on dark wood) with the preinstalled Playwright Chromium.
// Usage: node scripts/make-icons.mjs   (never run `playwright install`; Chromium is already present)
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const repo = join(dirname(fileURLToPath(import.meta.url)), '..');
const pub = join(repo, 'public');
const source = `data:image/jpeg;base64,${readFileSync(join(repo, 'art', 'icon-source.jpg')).toString('base64')}`;

// The disc in the source: centre (1008, 1008), radius about 750 px.
const CX = 1008;
const CY = 1008;
// crop: side of the square cut around the disc centre, in source pixels.
//  1700: the disc fills ~88% of the icon, a little wood and glow around it.
//  2000: maskable — the disc radius is 0.375 of the icon, inside the 40% circular safe zone.
//  1560: favicon — at 64 px the disc should fill almost all of it.
const targets = [
  { file: 'icon-192.png', size: 192, crop: 1700 },
  { file: 'icon-512.png', size: 512, crop: 1700 },
  { file: 'icon-maskable-512.png', size: 512, crop: 2000 },
  { file: 'apple-touch-icon.png', size: 180, crop: 1700 },
  { file: 'favicon.png', size: 64, crop: 1560 },
];

const executablePath = existsSync(chromium.executablePath()) ? undefined : '/opt/pw-browsers/chromium';
const browser = await chromium.launch(executablePath ? { executablePath } : {});
try {
  const page = await browser.newPage();
  await page.setContent('<!doctype html><body></body>');
  for (const { file, size, crop } of targets) {
    const dataUrl = await page.evaluate(
      async ({ source, size, crop, CX, CY }) => {
        const img = new Image();
        img.src = source;
        await img.decode();
        const c = document.createElement('canvas');
        c.width = size;
        c.height = size;
        const ctx = c.getContext('2d');
        ctx.fillStyle = '#1e120a'; // dark wood, for any part of the crop outside the source
        ctx.fillRect(0, 0, size, size);
        ctx.imageSmoothingQuality = 'high';
        // cx - crop/2 may fall outside the image; drawImage clips, the fill shows there
        const k = size / crop;
        ctx.drawImage(img, (crop / 2 - CX) * k, (crop / 2 - CY) * k, img.width * k, img.height * k);
        return c.toDataURL('image/png');
      },
      { source, size, crop, CX, CY },
    );
    writeFileSync(join(pub, file), Buffer.from(dataUrl.split(',')[1], 'base64'));
    console.log(`wrote public/${file}`);
  }
} finally {
  await browser.close();
}

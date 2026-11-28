// Converts the owner's menu artwork art/menu-bg.png into public/menu-bg.jpg (same 768 × 1376 size,
// never upscaled) with the preinstalled Playwright Chromium: the highest JPEG quality that keeps
// the file at or under 250 KB.
// Usage: npm run menu-bg   (never run `playwright install`; Chromium is already present)
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const repo = join(dirname(fileURLToPath(import.meta.url)), '..');
const source = `data:image/png;base64,${readFileSync(join(repo, 'art', 'menu-bg.png')).toString('base64')}`;
const MAX_BYTES = 250 * 1024;

const executablePath = existsSync(chromium.executablePath()) ? undefined : '/opt/pw-browsers/chromium';
const browser = await chromium.launch(executablePath ? { executablePath } : {});
try {
  const page = await browser.newPage();
  await page.setContent('<!doctype html><body></body>');
  const { width, height, jpegs } = await page.evaluate(async (src) => {
    const img = new Image();
    img.src = src;
    await img.decode();
    const c = document.createElement('canvas');
    c.width = img.width;
    c.height = img.height;
    c.getContext('2d').drawImage(img, 0, 0);
    const jpegs = [];
    for (let q = 0.92; q >= 0.5; q -= 0.04) jpegs.push({ q, url: c.toDataURL('image/jpeg', q) });
    return { width: img.width, height: img.height, jpegs };
  }, source);
  const pick = jpegs
    .map(({ q, url }) => ({ q, bytes: Buffer.from(url.split(',')[1], 'base64') }))
    .find((j) => j.bytes.length <= MAX_BYTES);
  if (!pick) throw new Error('menu-bg.jpg does not fit in 250 KB even at quality 0.5');
  writeFileSync(join(repo, 'public', 'menu-bg.jpg'), pick.bytes);
  console.log(`wrote public/menu-bg.jpg ${width}x${height}, quality ${pick.q.toFixed(2)}, ${pick.bytes.length} bytes`);
} finally {
  await browser.close();
}

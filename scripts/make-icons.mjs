// Renders the PWA icons (PNG) from public/icon.svg with the preinstalled Playwright Chromium.
// Usage: node scripts/make-icons.mjs   (never run `playwright install`; Chromium is already present)
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const pub = join(dirname(fileURLToPath(import.meta.url)), '..', 'public');
const svg = readFileSync(join(pub, 'icon.svg'), 'utf8');

// size: output pixels; scale: how much of the canvas the clock mark fills (maskable icons keep it
// inside the 80% safe zone, the wood background still bleeds to the edges).
const targets = [
  { file: 'icon-192.png', size: 192, scale: 1 },
  { file: 'icon-512.png', size: 512, scale: 1 },
  { file: 'icon-maskable-512.png', size: 512, scale: 0.78 },
  { file: 'apple-touch-icon.png', size: 180, scale: 0.9 },
];

const executablePath = existsSync(chromium.executablePath()) ? undefined : '/opt/pw-browsers/chromium';
const browser = await chromium.launch(executablePath ? { executablePath } : {});
try {
  for (const { file, size, scale } of targets) {
    const page = await browser.newPage({ viewport: { width: size, height: size }, deviceScaleFactor: 1 });
    await page.setContent(
      `<!doctype html><style>html,body{margin:0;background:#1e120a}svg{display:block;width:${size}px;height:${size}px}
       #mark{transform:scale(${scale});transform-origin:256px 256px}</style>${svg}`,
    );
    writeFileSync(join(pub, file), await page.screenshot({ type: 'png', omitBackground: false }));
    await page.close();
    console.log(`wrote public/${file}`);
  }
} finally {
  await browser.close();
}

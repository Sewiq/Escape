// Turns the owner's generated artwork ("AGY" sources in art/ and art/batch2/) into small web assets
// in public/art/ and writes src/art-manifest.ts, which tells the game which images exist. Anything
// missing keeps its code-drawn version in the game, so a new source only needs to be dropped into
// art/batch2/ under its expected name and this script run again.
// Rendering uses the preinstalled Playwright Chromium (canvas drawing, no extra dependencies).
// Usage: npm run art   [--out <dir>: write public/art/ and src/art-manifest.ts under <dir> instead
//        of the repository, used by the idempotency test]
// Never run `playwright install`; Chromium is already present.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const repo = join(dirname(fileURLToPath(import.meta.url)), '..');
const outArg = process.argv.indexOf('--out');
const outRoot = outArg > 0 ? resolve(process.argv[outArg + 1]) : repo;
const outDir = join(outRoot, 'public', 'art');
const manifestPath = join(outRoot, 'src', 'art-manifest.ts');
const MAX_BYTES = 120 * 1024;

// Every source the game knows. kind decides the treatment:
//   item     → 256 × 256 PNG, flat background margin trimmed so the object fills the tile
//   painting → JPEG at most 800 px wide (the picture prefab's canvas)
//   texture  → 512 × 512 JPEG meant to tile
//   image    → JPEG at most 512 px on its longer side (not used by the game yet)
const SOURCES = [
  { file: 'item-key-small.png', kind: 'item', group: 'items', key: 'key-small' },
  { file: 'item-clock-hand.png', kind: 'item', group: 'items', key: 'clock-hand' },
  { file: 'item-gear.png', kind: 'item', group: 'items', key: 'gear' },
  { file: 'item-key-iron.png', kind: 'item', group: 'items', key: 'key-iron' },
  { file: 'item-key-brass.png', kind: 'item', group: 'items', key: 'key-brass' },
  { file: 'painting-2.png', kind: 'painting', group: 'paintings', key: 2 },
  { file: 'painting-3.png', kind: 'painting', group: 'paintings', key: 3 },
  { file: 'painting-5.png', kind: 'painting', group: 'paintings', key: 5 },
  { file: 'tex-floor.png', kind: 'texture', group: 'textures', key: 'floor' },
  { file: 'tex-wall.png', kind: 'texture', group: 'textures', key: 'wall' },
  { file: 'tex-wood.png', kind: 'texture', group: 'textures', key: 'wood' },
  { file: 'clock-face.png', kind: 'image', group: 'images', key: 'clock-face' },
  { file: 'blueprint-paper.png', kind: 'image', group: 'images', key: 'blueprint-paper' },
];

// Sources present on disk that must not be used. Matched by content hash, so a replacement saved
// under the same name is picked up without touching this list.
const SKIP = [
  // The first tex-wall.png is poor quality (the owner's verdict); a better one will follow.
  { file: 'tex-wall.png', sha256: '3c17cd1d6420975f57616cb70343ab7a974549fe1f9ed4f567cf35382fe4eb4f' },
];

const GROUPS = ['items', 'paintings', 'textures', 'images'];

const sha256 = (buf) => createHash('sha256').update(buf).digest('hex');

function findSource(file) {
  for (const dir of [join(repo, 'art', 'batch2'), join(repo, 'art')]) {
    const p = join(dir, file);
    if (existsSync(p)) return p;
  }
  return null;
}

const outName = (src) => (src.kind === 'item' ? src.file : src.file.replace(/\.png$/, '.jpg'));

// Writes only when the bytes differ, so a re-run leaves the files (and their mtimes) alone.
function writeIfChanged(path, bytes) {
  if (existsSync(path) && readFileSync(path).equals(bytes)) return false;
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, bytes);
  return true;
}

async function render(page, src, bytes) {
  const dataUrl = `data:image/png;base64,${bytes.toString('base64')}`;
  return page.evaluate(
    async ({ dataUrl, kind, maxBytes }) => {
      const img = new Image();
      img.src = dataUrl;
      await img.decode();
      const canvasOf = (w, h) => {
        const c = document.createElement('canvas');
        c.width = w;
        c.height = h;
        return c;
      };
      // Downscale in halving steps: one big jump aliases thin edges.
      const scaled = (source, sx, sy, sw, sh, w, h, fill) => {
        let cur = canvasOf(sw, sh);
        const cctx = cur.getContext('2d');
        if (fill) {
          cctx.fillStyle = fill;
          cctx.fillRect(0, 0, sw, sh);
        }
        cctx.drawImage(source, sx, sy, sw, sh, 0, 0, sw, sh);
        let cw = sw;
        let ch = sh;
        while (cw / 2 >= w && ch / 2 >= h) {
          cw = Math.round(cw / 2);
          ch = Math.round(ch / 2);
          const step = canvasOf(cw, ch);
          const sctx = step.getContext('2d');
          sctx.imageSmoothingQuality = 'high';
          sctx.drawImage(cur, 0, 0, cw, ch);
          cur = step;
        }
        const out = canvasOf(w, h);
        const octx = out.getContext('2d');
        octx.imageSmoothingQuality = 'high';
        octx.drawImage(cur, 0, 0, w, h);
        return out;
      };
      const jpeg = (c) => {
        for (let q = 0.9; q >= 0.5; q -= 0.05) {
          const url = c.toDataURL('image/jpeg', q);
          if ((url.length - 23) * 0.75 <= maxBytes) return { url, note: `jpeg q${q.toFixed(2)}` };
        }
        throw new Error('does not fit the size limit even at JPEG quality 0.5');
      };

      const W = img.width;
      const H = img.height;
      if (kind === 'item') {
        // Background colour: the median of the four corner patches.
        const full = canvasOf(W, H);
        const fctx = full.getContext('2d');
        fctx.drawImage(img, 0, 0);
        const px = fctx.getImageData(0, 0, W, H).data;
        const samples = [];
        const P = 16;
        for (const [cx, cy] of [[0, 0], [W - P, 0], [0, H - P], [W - P, H - P]]) {
          for (let y = cy; y < cy + P; y++) for (let x = cx; x < cx + P; x++) samples.push((y * W + x) * 4);
        }
        const med = [0, 1, 2].map((k) => {
          const v = samples.map((i) => px[i + k]).sort((a, b) => a - b);
          return v[v.length >> 1];
        });
        // Bounding box of everything clearly different from the background.
        let x0 = W;
        let y0 = H;
        let x1 = -1;
        let y1 = -1;
        for (let y = 0; y < H; y++) {
          for (let x = 0; x < W; x++) {
            const i = (y * W + x) * 4;
            const d = Math.max(Math.abs(px[i] - med[0]), Math.abs(px[i + 1] - med[1]), Math.abs(px[i + 2] - med[2]));
            if (d > 28) {
              if (x < x0) x0 = x;
              if (x > x1) x1 = x;
              if (y < y0) y0 = y;
              if (y > y1) y1 = y;
            }
          }
        }
        if (x1 < 0) throw new Error('no object found on the background');
        // Square crop around the object with a small even margin, on the original background.
        const side = Math.round(Math.max(x1 - x0 + 1, y1 - y0 + 1) * 1.1);
        const cx = (x0 + x1 + 1) / 2;
        const cy = (y0 + y1 + 1) / 2;
        const sx = Math.round(cx - side / 2);
        const sy = Math.round(cy - side / 2);
        const bg = `rgb(${med[0]},${med[1]},${med[2]})`;
        const out = scaled(img, sx, sy, side, side, 256, 256, bg);
        const url = out.toDataURL('image/png');
        return { url, note: `png, crop ${side}px at ${sx},${sy}`, w: 256, h: 256 };
      }
      if (kind === 'painting') {
        const w = Math.min(800, W);
        const h = Math.round((H * w) / W);
        return { ...jpeg(scaled(img, 0, 0, W, H, w, h)), w, h };
      }
      if (kind === 'texture') return { ...jpeg(scaled(img, 0, 0, W, H, 512, 512)), w: 512, h: 512 };
      const k = Math.min(1, 512 / Math.max(W, H));
      const w = Math.round(W * k);
      const h = Math.round(H * k);
      return { ...jpeg(scaled(img, 0, 0, W, H, w, h)), w, h };
    },
    { dataUrl, kind: src.kind, maxBytes: MAX_BYTES },
  );
}

function manifestSource(entries) {
  const lines = [
    '// Generated by scripts/make-art.mjs (npm run art) from the sources in art/ and art/batch2/.',
    '// Do not edit by hand. Lists only the images that exist; the game draws the rest itself.',
    '// URLs are relative to the page, so they work under any hosting sub-path.',
    'export const ART = {',
  ];
  for (const group of GROUPS) {
    const items = entries.filter((e) => e.group === group);
    if (items.length === 0) {
      lines.push(`  ${group}: {},`);
      continue;
    }
    lines.push(`  ${group}: {`);
    for (const e of items) {
      const key = typeof e.key === 'number' || /^[a-z]+$/.test(e.key) ? e.key : `'${e.key}'`;
      lines.push(`    ${key}: 'art/${e.out}',`);
    }
    lines.push('  },');
  }
  lines.push('} as const;', '');
  return lines.join('\n');
}

const plan = [];
for (const src of SOURCES) {
  const path = findSource(src.file);
  if (!path) {
    console.log(`missing  ${src.file} (the game keeps its code-drawn version)`);
    continue;
  }
  const bytes = readFileSync(path);
  const hash = sha256(bytes);
  if (SKIP.some((s) => s.file === src.file && s.sha256 === hash)) {
    console.log(`skipped  ${src.file} (listed in SKIP)`);
    continue;
  }
  plan.push({ ...src, bytes, out: outName(src) });
}

const executablePath = existsSync(chromium.executablePath()) ? undefined : '/opt/pw-browsers/chromium';
const browser = await chromium.launch(executablePath ? { executablePath } : {});
try {
  const page = await browser.newPage();
  await page.setContent('<!doctype html><body></body>');
  for (const src of plan) {
    const { url, note, w, h } = await render(page, src, src.bytes);
    const out = Buffer.from(url.split(',')[1], 'base64');
    if (out.length > MAX_BYTES) throw new Error(`${src.out} is ${out.length} bytes, over ${MAX_BYTES}`);
    const changed = writeIfChanged(join(outDir, src.out), out);
    console.log(`${changed ? 'wrote   ' : 'same    '} public/art/${src.out} ${w}x${h}, ${note}, ${out.length} bytes`);
  }
} finally {
  await browser.close();
}

// Remove stale outputs whose source disappeared or got skipped.
const keep = new Set(plan.map((p) => p.out));
if (existsSync(outDir)) {
  for (const f of readdirSync(outDir)) {
    if (!keep.has(f)) {
      rmSync(join(outDir, f));
      console.log(`removed  public/art/${f}`);
    }
  }
}

const changed = writeIfChanged(manifestPath, Buffer.from(manifestSource(plan)));
console.log(`${changed ? 'wrote   ' : 'same    '} src/art-manifest.ts (${plan.length} images)`);

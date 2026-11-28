// Node helpers for tests/scene/artPipeline.test.ts, kept in plain JS because the project has no
// Node type definitions (types in artFs.d.mts).
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

export const repo = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

/** Sorted file names in <root>/public/art/ with their sizes. */
export function artFiles(root = repo) {
  const dir = join(root, 'public', 'art');
  return readdirSync(dir)
    .sort()
    .map((name) => ({ name, size: statSync(join(dir, name)).size }));
}

export const artBytes = (root, name) => readFileSync(join(root, 'public', 'art', name)).toString('base64');
export const manifestText = (root = repo) => readFileSync(join(root, 'src', 'art-manifest.ts'), 'utf8');

/** Runs scripts/make-art.mjs writing under `out`; returns its log. */
export const runArt = (out) =>
  execFileSync('node', [join(repo, 'scripts', 'make-art.mjs'), '--out', out], { encoding: 'utf8' });

export const tempDir = (prefix) => mkdtempSync(join(tmpdir(), prefix));
export const removeDir = (dir) => rmSync(dir, { recursive: true, force: true });

export const hasChromium = existsSync(chromium.executablePath()) || existsSync('/opt/pw-browsers/chromium');

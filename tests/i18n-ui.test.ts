import { expect, test } from 'vitest';
import { pl } from '../src/i18n/pl';

// Every text key written literally in the UI sources: t('…') calls and 'ui.…' literals
// passed through helpers (e.g. menu buttons, the mute label).
const sources = import.meta.glob<string>('../src/ui/*.ts', { query: '?raw', import: 'default', eager: true });

function uiKeys(): Map<string, string> {
  const keys = new Map<string, string>();
  for (const [file, src] of Object.entries(sources)) {
    for (const m of src.matchAll(/\bt\(\s*['"`]([^'"`]+)['"`]/g)) keys.set(m[1]!, file);
    for (const m of src.matchAll(/['"`](ui\.[A-Za-z][\w.-]*)['"`]/g)) keys.set(m[1]!, file);
  }
  return keys;
}

test('the scan finds the UI keys', () => {
  const keys = uiKeys();
  for (const k of ['ui.start', 'ui.ok', 'ui.unmute', 'ui.cancel']) expect(keys.has(k), k).toBe(true);
});

test('every text key used in src/ui exists in pl', () => {
  for (const [key, file] of uiKeys()) expect(pl[key], `${key} (${file})`).toBeTruthy();
});

test('dial unit labels come from pl', () => {
  const src = sources['../src/ui/dialPad.ts'] ?? '';
  expect(src).toContain('mountDialPad');
  expect(src).not.toMatch(/['"`][−+-]?\d+ ?(h|min)['"`]/);
  expect(pl['ui.unitMin']).toBe('min');
  expect(pl['ui.unitHour']).toBe('godz.');
});

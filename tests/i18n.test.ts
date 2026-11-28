import { afterEach, expect, test, vi } from 'vitest';
import { LEVELS } from '../src/levels';
import { pl } from '../src/i18n/pl';
import { t } from '../src/i18n';

afterEach(() => vi.restoreAllMocks());

test('every TextKey used by every level exists in pl', () => {
  for (const level of LEVELS) {
    const keys = [
      level.title,
      ...level.rooms.map((r) => r.name),
      ...level.items.map((i) => i.name),
      ...level.hints.flatMap((h) => h.texts),
    ];
    for (const key of keys) expect(pl[key], key).toBeTruthy();
  }
});

test('has the required ui texts', () => {
  for (const k of ['start', 'continue', 'restart', 'back', 'hint', 'mute', 'rotate', 'escaped', 'time', 'hintsUsed', 'noWebgl', 'confirm']) {
    expect(pl[`ui.${k}`], k).toBeTruthy();
  }
  expect(pl['ui.escaped']).toContain('Udało');
});

test('t returns the text for a known key', () => expect(t('ui.start')).toBe(pl['ui.start']));

test('t substitutes variables', () => {
  expect(t('ui.time', { time: '03:15' })).toContain('03:15');
  expect(t('ui.hintsUsed', { count: 2 })).toContain('2');
});

test('t returns the key itself for a missing key', () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  expect(t('no.such.key')).toBe('no.such.key');
  expect(warn).toHaveBeenCalled();
});

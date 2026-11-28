import type { TextKey } from '../engine/types';
import { pl } from './pl';

// Looks up a Polish text; `{name}` placeholders are replaced from `vars`.
export function t(key: TextKey, vars?: Record<string, string | number>): string {
  const text = pl[key];
  if (text === undefined) {
    console.warn(`i18n: missing text for key "${key}"`);
    return key;
  }
  if (!vars) return text;
  return text.replace(/\{(\w+)\}/g, (match, name: string) => (name in vars ? String(vars[name]) : match));
}

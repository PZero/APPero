import { it } from './it';
import { en } from './en';
import type { Lang } from '../data/types';

export type Key = keyof typeof it;
export const dictionaries = { it, en } as const;
export const LANGS: Lang[] = ['it', 'en'];
export const LANG_NAME: Record<Lang, string> = { it: 'Italiano', en: 'English' };
export const LANG_NAME_IN: Record<Lang, Record<Lang, string>> = {
  it: { it: 'italiano', en: 'inglese' },
  en: { it: 'Italian', en: 'English' },
};

export function t(lang: Lang, key: Key, vars?: Record<string, string | number>): string {
  let s: string = dictionaries[lang][key] ?? dictionaries.it[key] ?? key;
  if (vars) for (const [k, v] of Object.entries(vars)) s = s.replaceAll(`{${k}}`, String(v));
  return s;
}

export function plural(lang: Lang, base: 'apps', n: number): string {
  const rule = new Intl.PluralRules(lang).select(n) === 'one' ? 'one' : 'other';
  return t(lang, `${base}.${rule}` as Key, { n });
}

/** Minimal inline markup: **bold** only. Input is trusted dictionary text. */
export function richText(s: string): string {
  return s.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
}

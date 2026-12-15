import { t as tr } from '../i18n';
import type { Key } from '../i18n';
import type { Lang } from '../data/types';

export const lang = (): Lang => (document.documentElement.lang === 'en' ? 'en' : 'it');
export const T = (key: Key, vars?: Record<string, string | number>) => tr(lang(), key, vars);
export const BASE = (document.body?.dataset.base ?? import.meta.env.BASE_URL).replace(/\/$/, '');
export const route = (path = '') => `${BASE}/${lang()}/${path}`;

export const $ = <E extends Element = HTMLElement>(sel: string, root: ParentNode = document) => root.querySelector<E>(sel);
export const $$ = <E extends Element = HTMLElement>(sel: string, root: ParentNode = document) => [...root.querySelectorAll<E>(sel)];

export function esc(s: unknown): string {
  return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

export function safeUrl(u: string | undefined): string {
  return u && /^(https?:|\/)/.test(u) ? esc(u) : '#';
}

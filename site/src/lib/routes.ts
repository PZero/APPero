import type { Lang } from '../data/types';

export const SITE_ORIGIN = 'https://pzero.github.io';
/** '/APPero' (no trailing slash). */
export const BASE = import.meta.env.BASE_URL.replace(/\/$/, '');
export const REPO_URL = 'https://github.com/PZero/APPero';

/** Route under a language prefix: `url('it', 'app/respiro/')` -> /APPero/it/app/respiro/ */
export function url(lang: Lang, path = ''): string {
  return `${BASE}/${lang}/${path}`;
}
export function asset(path: string): string {
  return `${BASE}/${path.replace(/^\//, '')}`;
}
export function absolute(pathname: string): string {
  return `${SITE_ORIGIN}${pathname}`;
}
export const kitUrl = (_lang?: Lang) => asset('APPERO.md');

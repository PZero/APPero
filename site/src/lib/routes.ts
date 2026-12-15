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
/** Developer page (humans). The raw kit stays published for AI agents: kitMdUrl(). */
export const kitUrl = (lang: Lang = 'it') => url(lang, 'developers/');
export const kitMdUrl = () => asset('APPERO.md');
export const STARTER_URL = 'https://github.com/PZero/APPero-starter';

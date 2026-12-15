import type { Lang, Localized } from '../data/types';
import { t } from '../i18n';

/** "3 giorni fa" up to 7 days, then a short date ("12 dic 2026"). */
export function relativeDate(lang: Lang, iso?: string, now = Date.now()): string {
  if (!iso) return '';
  const then = Date.parse(iso);
  const diff = now - then;
  const rtf = new Intl.RelativeTimeFormat(lang, { numeric: 'auto' });
  const min = 60000, hour = 3600000, day = 86400000;
  if (diff < 0 || diff >= 7 * day) return shortDate(lang, iso);
  if (diff < hour) return rtf.format(-Math.max(1, Math.round(diff / min)), 'minute');
  if (diff < day) return rtf.format(-Math.round(diff / hour), 'hour');
  return rtf.format(-Math.round(diff / day), 'day');
}
export function shortDate(lang: Lang, iso?: string): string {
  if (!iso) return '';
  return new Intl.DateTimeFormat(lang, { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(iso));
}
export const formatNumber = (lang: Lang, n: number) => new Intl.NumberFormat(lang).format(n);

/** Picks text in `lang`, else the other language (flagging the fallback). */
export function pickLocalized(lang: Lang, value: Localized | undefined): { text: string; lang: Lang; fallback: boolean } {
  const other: Lang = lang === 'it' ? 'en' : 'it';
  if (value?.[lang]) return { text: value[lang]!, lang, fallback: false };
  if (value?.[other]) return { text: value[other]!, lang: other, fallback: true };
  return { text: '', lang, fallback: false };
}

export function domainOf(href: string): string {
  try { return new URL(href).hostname.replace(/^www\./, ''); } catch { return href; }
}

export function languagesLabel(codes: string[]): string {
  return codes.map((c) => c.toUpperCase()).join(' · ');
}

/** Very small, safe markdown: paragraphs, "- " lists, **bold**, `code`. */
export function miniMarkdown(src: string): string {
  const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const inline = (s: string) => esc(s).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/`([^`]+)`/g, '<code>$1</code>');
  return src.trim().split(/\n{2,}/).map((block) => {
    const lines = block.split('\n');
    if (lines.every((l) => /^\s*[-*] /.test(l))) return `<ul>${lines.map((l) => `<li>${inline(l.replace(/^\s*[-*] /, ''))}</li>`).join('')}</ul>`;
    return `<p>${inline(lines.join(' '))}</p>`;
  }).join('');
}

export { t };

/** Returns the colour only if it is a plain #rgb / #rrggbb hex (it ends up in an inline style). */
export function validTint(c?: string): string | undefined {
  return c && /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(c) ? c : undefined;
}

const MOODS: Record<string, string> = {
  games: 'violet', entertainment: 'violet', 'health-fitness': 'mint', medical: 'mint', productivity: 'lemon', business: 'lemon',
  finance: 'lemon', 'food-drink': 'coral', education: 'sky', books: 'sky', kids: 'sky',
};
/** Sphere colour for a category dot (one colour per macro area, "peach" for the rest). */
export const moodOf = (id: string): string => MOODS[id] ?? 'peach';

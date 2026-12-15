import type { Lang } from '../data/types';
import { t } from '../i18n';

export type Band = 'excellent' | 'great' | 'good' | 'below';
export function bandOf(score: number): Band {
  if (score >= 90) return 'excellent';
  if (score >= 80) return 'great';
  if (score >= 70) return 'good';
  return 'below';
}
export const bandLabel = (lang: Lang, score: number) => t(lang, `score.${bandOf(score)}`);
export const scoreAria = (lang: Lang, score: number) =>
  t(lang, 'score.aria', { n: score, band: bandLabel(lang, score).toLowerCase() });
export const bandColor = (band: Band) =>
  band === 'below' ? 'var(--color-danger)' : band === 'good' ? 'var(--color-warning)' : 'var(--color-success)';

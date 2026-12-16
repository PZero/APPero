// Shared helpers for the AI review rounds (report page and admin panel). Contract: docs/MODELLO-DATI.md, "Revisore AI".
import type { Outcome, ReviewRound, ReviewShot } from '../data/types';
import { firebaseWebConfig } from '../firebase.config';

/** Checklist order of the areas (docs/qualita/CHECKLIST.md). */
export const REVIEW_AREAS = ['FUN', 'INS', 'OFF', 'VEL', 'ACC', 'SEC', 'PRIV', 'SCH', 'ETI', 'CUR', 'MAN'] as const;
export const AREA_WEIGHTS: Record<string, number> = { FUN: 15, INS: 10, OFF: 10, VEL: 10, ACC: 15, SEC: 10, PRIV: 15, SCH: 5, ETI: 5, CUR: 5, MAN: 0 };
/** Minimum score of an area to get in, and the "Buona" threshold of the overall score. */
export const AREA_MIN = 60;
export const SCORE_MIN = 70;

/** Order used in the charts and in the "fix first" list (most urgent first). */
export const OUTCOME_ORDER: Outcome[] = ['blocking', 'improve', 'needs_human', 'tip', 'pass', 'not_applicable'];
/** Order of the parts in the outcome bar (good first, then what to look at). */
export const OUTCOME_BAR: Outcome[] = ['pass', 'tip', 'improve', 'blocking', 'needs_human'];
export const OUTCOME_ICON: Record<Outcome, string> = {
  pass: 'circle-check', improve: 'triangle-alert', blocking: 'octagon-alert', tip: 'lightbulb', needs_human: 'user', not_applicable: 'check',
};
export const OUTCOME_BADGE: Record<Outcome, string> = {
  pass: 'success', improve: 'warning', blocking: 'danger', tip: 'info', needs_human: 'neutral', not_applicable: 'neutral',
};

export const isActive = (s?: string) => s === 'queued' || s === 'running' || s === 'awaiting_approval';

/** Public download URL of a review screenshot in Cloud Storage. Paths starting with "/" are site files (demo fixtures). */
export function shotUrl(s: ReviewShot): string {
  if (s.path.startsWith('/')) return s.path;
  const bucket = import.meta.env.PUBLIC_FIREBASE_STORAGE_BUCKET || firebaseWebConfig.storageBucket;
  return `https://firebasestorage.googleapis.com/v0/b/${bucket}/o/${encodeURIComponent(s.path)}?alt=media`;
}

/** "01-cookie-banner.jpg" -> { kind: 'cookie-banner' } ; "04-page-2.jpg" -> { kind: 'page', n: 2 } */
export function shotKind(name: string): { kind: string; n?: number } {
  const m = /^\d+-(.+?)\.(?:jpe?g|png|webp|svg)$/i.exec(name);
  const k = m ? m[1] : name;
  const p = /^page-(\d+)$/.exec(k);
  return p ? { kind: 'page', n: Number(p[1]) } : { kind: k };
}

export type ConfidenceLevel = 'high' | 'mid' | 'low';
export const confidenceLevel = (c: number): ConfidenceLevel => (c >= 0.85 ? 'high' : c >= 0.6 ? 'mid' : 'low');

/** Rounds sorted newest first; the latest done one carries the report. */
export function sortRounds(rounds: ReviewRound[]): ReviewRound[] {
  return [...rounds].sort((a, b) => (b.number ?? 0) - (a.number ?? 0));
}

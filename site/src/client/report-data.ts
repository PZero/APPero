// Data for the review report. Two sources with the same shape:
//  - Firestore: `apps/{appId}/reviews` (public read) + `apps/{appId}` (readable when published, or by its members/staff)
//  - demo fixture (PUBLIC_DEMO_ADMIN=true or `?demo=1`): src/data/fixtures/review-demo.json
import type { ReviewRound, ReviewRounds } from '../data/types';

export interface ReportApp { name: string; icon: string; slug?: string; maskable?: boolean; bg?: string; tint?: string; published?: boolean }
export interface ReportData { app: ReportApp | null; rounds: ReviewRound[]; reviewRounds: ReviewRounds | null; demo: boolean }
export class NotFound extends Error {}

export const DEMO = import.meta.env.PUBLIC_DEMO_ADMIN === 'true' || new URLSearchParams(location.search).get('demo') === '1';

function iso(v: unknown): unknown {
  if (v && typeof (v as { toDate?: unknown }).toDate === 'function') return (v as { toDate(): Date }).toDate().toISOString();
  if (Array.isArray(v)) return v.map(iso);
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, iso(x)]));
  return v;
}

async function demoData(appId: string, known: Record<string, ReportApp>): Promise<ReportData> {
  const [{ default: demo }, { default: extra }] = await Promise.all([import('../data/fixtures/review-demo.json'), import('../data/fixtures/admin-demo.json')]);
  const entry = (demo.apps as Record<string, { reviewRounds: ReviewRounds; reviews: unknown[] }>)[appId];
  const queued = (extra.apps as unknown as { id: string; listing: { name: string; iconUrl: string; iconMaskable?: boolean; themeColor?: string } }[]).find((a) => a.id === appId);
  const app = known[appId] ? { ...known[appId], published: true } : queued ? { name: queued.listing.name, icon: queued.listing.iconUrl, maskable: queued.listing.iconMaskable !== false, tint: queued.listing.themeColor } : null;
  if (!entry && !app) throw new NotFound();
  return { app, rounds: structuredClone((entry?.reviews ?? []) as ReviewRound[]), reviewRounds: entry?.reviewRounds ?? null, demo: true };
}

/** Waits for the first auth state, only if this browser was signed in before (members can read their unpublished app). */
async function maybeSignedIn(): Promise<void> {
  try { if (!localStorage.getItem('appero.user')) return; } catch { return; }
  const { auth } = await import('./firebase');
  const { onAuthStateChanged } = await import('firebase/auth');
  await new Promise<void>((resolve) => { const off = onAuthStateChanged(auth(), () => { off(); resolve(); }); setTimeout(resolve, 2500); });
}

async function firestoreData(appId: string, known: Record<string, ReportApp>): Promise<ReportData> {
  const [{ db }, fs] = await Promise.all([import('./firebase'), import('firebase/firestore')]);
  const { collection, doc, getDoc, getDocs, limit, orderBy, query } = fs;
  const revSnap = await getDocs(query(collection(db(), 'apps', appId, 'reviews'), orderBy('number', 'desc'), limit(12)));
  const rounds = revSnap.docs.map((d) => ({ id: d.id, ...(iso(d.data()) as object) }) as ReviewRound);
  let app: ReportApp | null = known[appId] ? { ...known[appId], published: true } : null;
  let reviewRounds: ReviewRounds | null = null;
  try {
    await maybeSignedIn();
    const s = await getDoc(doc(db(), 'apps', appId));
    if (s.exists()) {
      const a = iso(s.data()) as { status?: string; slug?: string; listing?: { name: string; iconUrl: string; iconMaskable?: boolean; backgroundColor?: string; themeColor?: string }; reviewRounds?: ReviewRounds };
      if (a.listing) app = { name: a.listing.name, icon: a.listing.iconUrl, slug: a.slug, maskable: a.listing.iconMaskable !== false, bg: a.listing.backgroundColor, tint: a.listing.themeColor, published: a.status === 'published' };
      reviewRounds = a.reviewRounds ?? null;
    }
  } catch { /* unpublished app, anonymous reader: rounds are public, the app document is not */ }
  // A round may carry a public snapshot of the listing (name, icon) for unpublished apps.
  const snap = (rounds.find((r) => (r as { app?: { name?: string } }).app?.name) as { app?: { name: string; iconUrl?: string } } | undefined)?.app;
  if (!app && snap) app = { name: snap.name, icon: snap.iconUrl ?? '' };
  if (!rounds.length && !app) throw new NotFound();
  return { app, rounds, reviewRounds, demo: false };
}

export function loadReport(appId: string, known: Record<string, ReportApp>): Promise<ReportData> {
  return DEMO ? demoData(appId, known) : firestoreData(appId, known);
}

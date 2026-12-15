// Mapping from discovery data to Firestore documents, and the app state machine.
// Contract: docs/MODELLO-DATI.md.

export const orgIdOf = (owner) => owner.toLowerCase();
export const appIdOf = (owner, repo) => `${owner.toLowerCase()}--${repo.toLowerCase()}`;

/** Public slug = repo name; on conflict `{repo}-{owner}`. `slugTaken(slug)` returns the appId using it, if any. */
export async function chooseSlug({ owner, repo, appId, slugTaken }) {
  const plain = repo.toLowerCase();
  const holder = await slugTaken(plain);
  if (!holder || holder === appId) return plain;
  return `${plain}-${owner.toLowerCase()}`;
}

/** Category stored on the app: games + genre becomes the `games-<genre>` subcategory id. */
export function categoryOf(appero) {
  if (appero?.category === 'games' && appero.gameGenre) return `games-${appero.gameGenre}`;
  return appero?.category ?? null;
}

export function buildListing({ appero, extracted, manifest }) {
  const m = manifest || {};
  const a = appero || {};
  const strip = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== null && v !== ''));
  return strip({
    name: m.name || m.short_name || '',
    shortName: m.short_name || m.name || '',
    subtitle: a.subtitle ?? {},
    description: strip(extracted.descriptions ?? {}),
    category: categoryOf(a),
    secondaryCategory: a.secondaryCategory,
    languages: a.languages ?? [],
    iconUrl: extracted.iconUrl || '',
    iconMaskable: Boolean(extracted.iconMaskable),
    screenshots: extracted.screenshots ?? [],
    privacyPolicy: a.privacyPolicy || '',
    support: a.support,
    themeColor: m.theme_color,
    backgroundColor: m.background_color,
  });
}

/** Fields whose change sends a published app back to review. */
const REVIEW_FIELDS = (doc) => [doc.url, doc.listing?.name, doc.listing?.iconUrl, doc.listing?.subtitle, doc.listing?.description];

const same = (a, b) => JSON.stringify(plain(a)) === JSON.stringify(plain(b));

/** Normalise Dates and Firestore Timestamps to ISO strings, sort keys, so documents can be compared. */
export function plain(v) {
  if (v === undefined) return null;
  if (v === null || typeof v !== 'object') return v;
  if (typeof v.toDate === 'function') return v.toDate().toISOString();
  if (v instanceof Date) return v.toISOString();
  if (Array.isArray(v)) return v.map(plain);
  return Object.fromEntries(Object.keys(v).sort().map((k) => [k, plain(v[k])]));
}

/**
 * State machine for an app after a check.
 * @returns {string|null} next status, or null when the app must not be touched (suspended/removed).
 */
export function decideStatus({ existing, next, pass }) {
  if (existing && ['suspended', 'removed'].includes(existing.status)) return null;
  // A published app never disappears because of a bad release: see pendingRelease in discovery.
  if (!pass) return existing?.status === 'published' ? 'published' : 'rejected';
  if (!existing) return 'in_review';
  switch (existing.status) {
    case 'published': {
      const changed = !same(REVIEW_FIELDS(existing), REVIEW_FIELDS(next));
      return changed ? 'in_review' : 'published';
    }
    case 'in_review': return 'in_review';
    default: return 'in_review'; // discovered, checking, rejected (fixed)
  }
}

/** Does this change affect what the public site shows? */
export function isPublicChange(existing, next) {
  const was = existing?.status === 'published';
  const is = next.status === 'published';
  if (!was && !is) return false;
  if (was !== is) return true;
  return !same([existing.listing, existing.release, existing.url, existing.slug, existing.quality?.score], [next.listing, next.release, next.url, next.slug, next.quality?.score]);
}

export { same };

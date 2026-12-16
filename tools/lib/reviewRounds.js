// Review-round policy (docs/MODELLO-DATI.md, "Giri di revisione").
// Pure decision function + Firestore helpers. They accept any Admin SDK Firestore instance
// (Cloud Functions, GitHub Actions, emulator), so the rule lives in exactly one place.

export const DEFAULT_FREE_ROUNDS = 2;
export const ACTIVE_STATUSES = ['queued', 'awaiting_approval', 'running'];
export const TRIGGERS = ['submit', 'resubmit', 'nightly', 'admin'];

export const roundIdOf = (number) => `r${String(number).padStart(4, '0')}`;
export const freeLimitOf = (cfg) => {
  const n = Number(cfg?.freeReviewRounds);
  return Number.isInteger(n) && n >= 0 ? n : DEFAULT_FREE_ROUNDS;
};

/**
 * Decides whether a new round must be created and in which status.
 * @param {{app: object, cfg?: object, trigger: string, appVersion: string, changed?: boolean}} p
 * @returns {{create: false, reason: string, roundId?: string} | {create: true, status: 'queued'|'awaiting_approval', number: number, cycleNumber: number, free: boolean, roundId: string, freeLimit: number, used: number}}
 */
export function decideRound({ app, cfg, trigger, appVersion, changed }) {
  if (!TRIGGERS.includes(trigger)) return { create: false, reason: 'bad_trigger' };
  if (!app) return { create: false, reason: 'no_app' };
  if (app.status !== 'in_review' && trigger !== 'admin') return { create: false, reason: 'not_in_review' };
  const rr = app.reviewRounds ?? {};
  const latest = rr.latest ?? null;
  if (latest && ACTIVE_STATUSES.includes(latest.status)) return { create: false, reason: 'active', roundId: latest.id };
  if ((trigger === 'nightly') && latest && latest.appVersion === appVersion) return { create: false, reason: 'already_reviewed', roundId: latest.id };
  // A developer who re-submits the same version with nothing changed does not burn a round by accident.
  if (trigger === 'resubmit' && latest && latest.appVersion === appVersion && changed !== true) return { create: false, reason: 'unchanged', roundId: latest.id };
  const freeLimit = freeLimitOf(cfg);
  const total = Number(rr.total) || 0;
  const used = Number(rr.used) || 0;
  const number = total + 1;
  const adminRound = trigger === 'admin';
  const cycleNumber = adminRound ? used : used + 1;
  const free = adminRound || cycleNumber <= freeLimit;
  return { create: true, status: free ? 'queued' : 'awaiting_approval', number, cycleNumber, free, roundId: roundIdOf(number), freeLimit, used: cycleNumber };
}

/** Public summary of the round state of an app (what get_status and the site show). */
export function roundsSummary(app, cfg) {
  const rr = app?.reviewRounds ?? {};
  const freeLimit = Number.isInteger(rr.freeLimit) ? rr.freeLimit : freeLimitOf(cfg);
  const used = Number(rr.used) || 0;
  return {
    used, freeLimit, freeLeft: Math.max(0, freeLimit - used),
    awaitingApproval: rr.latest?.status === 'awaiting_approval',
    latest: rr.latest ? { roundId: rr.latest.id, status: rr.latest.status, appVersion: rr.latest.appVersion ?? null } : null,
  };
}

/** Public listing data copied onto a round (`app` field) so the report can show name and icon of an app that is not published yet. */
export function appSnapshot(app) {
  const name = String(app?.listing?.name ?? '').trim().slice(0, 100);
  const icon = String(app?.listing?.iconUrl ?? '');
  return name ? { name, iconUrl: /^https:\/\//.test(icon) ? icon : '' } : null;
}

/**
 * Creates the next round of an app in one transaction (review doc + counters on the app doc).
 * Returns { created, reason?, roundId, status, free, number }.
 */
export async function requestRound(db, appId, { trigger, now = new Date(), appVersion, changed } = {}) {
  const appRef = db.doc(`apps/${appId}`);
  return db.runTransaction(async (tx) => {
    const [appSnap, cfgSnap] = await Promise.all([tx.get(appRef), tx.get(db.doc('config/store'))]);
    const app = appSnap.exists ? appSnap.data() : null;
    const version = appVersion ?? String(app?.release?.tag ?? '');
    const d = decideRound({ app, cfg: cfgSnap.exists ? cfgSnap.data() : {}, trigger, appVersion: version, changed });
    if (!d.create) return { created: false, reason: d.reason, roundId: d.roundId ?? null };
    const rr = app.reviewRounds ?? {};
    tx.set(db.doc(`apps/${appId}/reviews/${d.roundId}`), {
      number: d.number, cycleNumber: d.cycleNumber, free: d.free, trigger, status: d.status,
      appVersion: version, createdAt: now, startedAt: null, finishedAt: null, model: null,
      ...(appSnapshot(app) ? { app: appSnapshot(app) } : {}),
    });
    tx.update(appRef, {
      reviewRounds: {
        used: d.used, freeLimit: d.freeLimit, total: d.number, resetAt: rr.resetAt ?? null,
        latest: { id: d.roundId, status: d.status, appVersion: version },
      },
    });
    return { created: true, roundId: d.roundId, status: d.status, free: d.free, number: d.number, cycleNumber: d.cycleNumber, freeLimit: d.freeLimit };
  });
}

/** Keeps `apps.reviewRounds.latest` in sync with the status of a round. */
export async function setLatestStatus(db, appId, roundId, status) {
  const ref = db.doc(`apps/${appId}`);
  await db.runTransaction(async (tx) => {
    const s = await tx.get(ref);
    const latest = s.data()?.reviewRounds?.latest;
    if (latest?.id === roundId) tx.update(ref, { 'reviewRounds.latest.status': status });
  });
}

/** The counter restarts from zero when the app gets published (updates get their free rounds again). */
export async function resetRounds(db, appId, now = new Date()) {
  const ref = db.doc(`apps/${appId}`);
  await db.runTransaction(async (tx) => {
    const s = await tx.get(ref);
    if (!s.exists) return;
    const rr = s.data().reviewRounds;
    if (rr && (rr.used ?? 0) === 0 && rr.resetAt) return;
    tx.update(ref, { 'reviewRounds.used': 0, 'reviewRounds.resetAt': now, ...(rr ? {} : { 'reviewRounds.freeLimit': DEFAULT_FREE_ROUNDS, 'reviewRounds.total': 0 }) });
  });
}

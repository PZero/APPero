// Job 2: validates the result file produced by the (untrusted-input) review job and writes it to Firestore + Storage.
// Takes injected `db` and `bucket` so it can run against the emulator or in unit tests.
import { readFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import { validateResult, MAX_SCREENSHOT_BYTES, NOT_CONFIGURED, cleanText, countOutcomes, scoreResults } from './schema.js';
import { FieldValue } from 'firebase-admin/firestore';
import { setLatestStatus, appSnapshot } from '../lib/reviewRounds.js';

export const storagePath = (appId, roundId, name) => `reviews/${appId}/${roundId}/${name}`;
const isJpeg = (buf) => buf.length > 3 && buf[0] === 0xff && buf[1] === 0xd8;

/** Marks a round as failed (and gives the free round back when the failure is not the app's fault). */
export async function failRound({ db, appId, roundId, reason, refund = true, now = new Date() }) {
  const ref = db.doc(`apps/${appId}/reviews/${roundId}`);
  const appRef = db.doc(`apps/${appId}`);
  await db.runTransaction(async (tx) => {
    const [rs, as] = await Promise.all([tx.get(ref), tx.get(appRef)]);
    if (!rs.exists) return;
    const r = rs.data();
    if (r.status === 'done') return;
    tx.update(ref, { status: 'failed', finishedAt: now, failReason: cleanText(reason, 300) });
    if (as.exists && as.data().reviewRounds?.latest?.id === roundId) {
      const upd = { 'reviewRounds.latest.status': 'failed' };
      if (refund && r.free !== false && (as.data().reviewRounds.used ?? 0) > 0 && r.trigger !== 'admin') upd['reviewRounds.used'] = as.data().reviewRounds.used - 1;
      tx.update(appRef, upd);
    }
  });
}

/**
 * @param {{db, bucket, appId: string, roundId: string, resultPath: string|null, shotDir: string, now?: Date}} p
 * @returns {Promise<{status: 'done'|'failed', reason?: string}>}
 */
export async function publishRound({ db, bucket, appId, roundId, resultPath, shotDir, now = new Date(), log = () => {} }) {
  let result = null;
  if (resultPath && existsSync(resultPath)) { try { result = JSON.parse(readFileSync(resultPath, 'utf8')); } catch { result = null; } }
  if (!result) { await failRound({ db, appId, roundId, reason: 'errore tecnico del revisore AI: nessun risultato', now }); return { status: 'failed', reason: 'no result' }; }
  const v = validateResult(result);
  if (!v.ok) { log(`invalid result: ${v.errors.slice(0, 5).join('; ')}`); await failRound({ db, appId, roundId, reason: 'errore tecnico del revisore AI: risultato non valido', now }); return { status: 'failed', reason: 'invalid' }; }
  if (!result.ok) {
    await failRound({ db, appId, roundId, reason: result.failReason || 'errore tecnico del revisore AI', refund: result.refund !== false, now });
    return { status: 'failed', reason: result.failReason };
  }

  // Screenshots first: only files declared in the result, JPEG, within the size cap.
  const shots = [];
  for (const s of result.screenshots ?? []) {
    const file = path.join(shotDir, s.name);
    if (!existsSync(file)) continue;
    const buf = readFileSync(file);
    if (!isJpeg(buf) || buf.length > MAX_SCREENSHOT_BYTES) continue;
    const dest = storagePath(appId, roundId, s.name);
    await bucket.file(dest).save(buf, { contentType: 'image/jpeg', resumable: false, metadata: { cacheControl: 'public, max-age=31536000, immutable' } });
    shots.push({ name: s.name, path: dest, viewport: s.viewport, caption: s.caption, width: s.width ?? 0, height: s.height ?? 0, bytes: buf.length });
  }
  // Recompute what can be recomputed: the file is data, the arithmetic is ours.
  const counts = countOutcomes(result.results ?? []);
  const { areaScores, overall } = scoreResults(result.results ?? []);

  const ref = db.doc(`apps/${appId}/reviews/${roundId}`);
  const snap = appSnapshot((await db.doc(`apps/${appId}`).get()).data()); // refreshed: the listing may have changed since the round was created
  await ref.update({
    ...(snap ? { app: snap } : {}),
    status: 'done', finishedAt: now, model: result.model ?? null, appVersion: result.appVersion ?? null,
    results: result.results ?? [], areaScores, overall, counts, summary: result.summary ?? { it: '', en: '' },
    usage: result.usage ?? null, screenshots: shots, inventory: result.inventory ?? null,
    failReason: null,
  });
  await db.doc(`apps/${appId}/reviews/${roundId}/private/admin`).set({
    injectionSuspected: Boolean(result.injectionSuspected), notes: result.privateNotes ?? null, createdAt: now,
  });
  await setLatestStatus(db, appId, roundId, 'done');
  await db.doc('config/store').set({ contentVersion: FieldValue.increment(1) }, { merge: true });
  return { status: 'done', screenshots: shots.length };
}
export { NOT_CONFIGURED };

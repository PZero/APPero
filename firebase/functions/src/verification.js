// Ownership proof for the web entrance: the developer publishes a token in /.well-known/appero.json.
// The token is a challenge, not a secret: knowing it does not help to impersonate another site,
// because it only counts when it is found on the origin being verified.
import { createHash, randomBytes } from 'node:crypto';

export const VERIFICATION_DAYS = 14;
const DAY = 86_400_000;
const sha256 = (s) => createHash('sha256').update(s).digest('hex');
export const tokenOf = (nonce, siteKey) => `appero-${sha256(`${nonce}:${siteKey}`).slice(0, 32)}`;
export const hashToken = sha256;
const ms = (v) => (typeof v?.toMillis === 'function' ? v.toMillis() : v instanceof Date ? v.getTime() : Number(v));

/** Creates (or reuses, while not expired) the verification record. Returns { token, expiresAt, reused }. */
export async function startVerification(db, { siteKey, origin, now = Date.now() }) {
  const ref = db.doc(`verifications/${siteKey}`);
  const snap = await ref.get();
  const d = snap.exists ? snap.data() : null;
  if (d && d.origin === origin && (d.verifiedAt || ms(d.expiresAt) > now)) {
    return { token: tokenOf(d.nonce, siteKey), expiresAt: ms(d.expiresAt), verified: Boolean(d.verifiedAt), reused: true };
  }
  const nonce = randomBytes(16).toString('hex');
  const token = tokenOf(nonce, siteKey);
  const expiresAt = now + VERIFICATION_DAYS * DAY;
  await ref.set({ origin, nonce, tokenHash: hashToken(token), createdAt: now, expiresAt });
  return { token, expiresAt, verified: false, reused: false };
}

/**
 * Checks the token found in the well-known file against the stored hash.
 * Returns { ok, reason?, markVerified? }.
 */
export async function checkToken(db, { siteKey, origin, found, now = Date.now() }) {
  const ref = db.doc(`verifications/${siteKey}`);
  const snap = await ref.get();
  if (!snap.exists) return { ok: false, reason: 'no-verification' };
  const d = snap.data();
  if (d.origin !== origin) return { ok: false, reason: 'origin-mismatch' };
  if (!d.verifiedAt && ms(d.expiresAt) <= now) return { ok: false, reason: 'expired' };
  if (typeof found !== 'string' || !found) return { ok: false, reason: 'missing-token' };
  if (hashToken(found) !== d.tokenHash) return { ok: false, reason: 'wrong-token' };
  if (!d.verifiedAt) await ref.update({ verifiedAt: now });
  return { ok: true };
}

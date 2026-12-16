// Fixed-window rate limits stored in Firestore (`rateLimits/{key}`, server only).
import { createHash } from 'node:crypto';

export const LIMITS = {
  check_app: { perIp: { limit: 30, windowMs: 3_600_000 } },
  start_verification: { perIp: { limit: 20, windowMs: 86_400_000 } },
  submit_app: { perIp: { limit: 30, windowMs: 86_400_000 }, perSite: { limit: 10, windowMs: 86_400_000 } },
  get_status: { perIp: { limit: 120, windowMs: 3_600_000 } },
};
export const GLOBAL_LIMIT = { limit: 3000, windowMs: 3_600_000 };

/** The IP is never stored in clear: only a truncated SHA-256. */
export const hashIp = (ip) => createHash('sha256').update(String(ip || 'unknown')).digest('hex').slice(0, 24);
export const safeKey = (k) => k.replace(/[^A-Za-z0-9:_.-]/g, '_').slice(0, 200);

/**
 * Counts one hit in a transaction. Returns { ok, retryAfterSec, count }.
 * `db` is a Firestore (Admin SDK) instance.
 */
export async function consume(db, key, { limit, windowMs }, now = Date.now()) {
  const ref = db.doc(`rateLimits/${safeKey(key)}`);
  return db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    const d = snap.exists ? snap.data() : null;
    const fresh = !d || now - d.windowStart >= windowMs;
    const count = fresh ? 0 : d.count;
    const windowStart = fresh ? now : d.windowStart;
    if (count >= limit) return { ok: false, count, retryAfterSec: Math.ceil((windowStart + windowMs - now) / 1000) };
    tx.set(ref, { count: count + 1, windowStart, windowMs, updatedAt: now });
    return { ok: true, count: count + 1, retryAfterSec: 0 };
  });
}

/** Applies the limits of a tool. Returns null when allowed, otherwise an error message. */
export async function enforce(db, tool, { ip, siteKey }, now = Date.now()) {
  const cfg = LIMITS[tool];
  const g = await consume(db, 'global:tools', GLOBAL_LIMIT, now);
  if (!g.ok) return `The store is receiving too many requests right now. Try again in ${g.retryAfterSec} seconds.`;
  const ipRes = await consume(db, `${tool}:ip:${hashIp(ip)}`, cfg.perIp, now);
  if (!ipRes.ok) return `Rate limit reached for ${tool} (${cfg.perIp.limit} per ${cfg.perIp.windowMs >= 86_400_000 ? 'day' : 'hour'}). Try again in ${Math.ceil(ipRes.retryAfterSec / 60)} minutes.`;
  if (cfg.perSite && siteKey) {
    const s = await consume(db, `${tool}:site:${siteKey}`, cfg.perSite, now);
    if (!s.ok) return `This site reached the limit of ${cfg.perSite.limit} ${tool} calls per day. Try again in ${Math.ceil(s.retryAfterSec / 3600)} hours.`;
  }
  return null;
}

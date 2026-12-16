import { describe, it, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { createStore } from '../src/store.js';
import { webIds } from '../src/ids.js';
import { startVerification, tokenOf, hashToken } from '../src/verification.js';
import { processWebApp, checkLiveUrl, getAppStatus } from '../src/web.js';
import { recheckWebApps } from '../src/nightly.js';
import { consume, enforce, LIMITS } from '../src/ratelimit.js';
import { testDb, clearDb, createSite } from './helpers.mjs';

let db; let store;
before(() => { db = testDb(); store = createStore(db); });
beforeEach(async () => { await clearDb(); await db.doc('config/store').set({ freeAppsDefault: 1, contentVersion: 1 }); });

const noLog = { info() {}, warn() {}, error() {} };

async function verifiedSite(opts = {}) {
  const site = createSite(opts);
  const ids = webIds(site.base);
  const v = await startVerification(db, { siteKey: ids.siteKey, origin: ids.origin });
  site.wellKnown.verification = v.token;
  return { site, ids, v };
}

describe('ids', () => {
  it('builds web ids', () => {
    assert.deepEqual(
      (({ orgId, appId }) => ({ orgId, appId }))(webIds('https://Meteo.Example.com/')),
      { orgId: 'web--meteo-example-com', appId: 'web--meteo-example-com--root' });
    assert.equal(webIds('https://example.com/Apps/Meteo/').appId, 'web--example-com--apps-meteo');
  });
  it('refuses unsafe urls', () => {
    for (const u of ['http://example.com/', 'https://example.com:8443/', 'https://user:pw@example.com/', 'https://127.0.0.1/', 'https://localhost/', 'https://[::1]/', 'https://169.254.169.254/', 'ftp://example.com', 'not a url']) assert.equal(webIds(u).ok, false, u);
  });
});

describe('verification token flow', () => {
  it('is idempotent while valid and renewed after expiry', async () => {
    const ids = webIds('https://app.example.com/demo/');
    const a = await startVerification(db, { siteKey: ids.siteKey, origin: ids.origin, now: 1_000 });
    const b = await startVerification(db, { siteKey: ids.siteKey, origin: ids.origin, now: 5_000 });
    assert.equal(a.token, b.token); assert.equal(b.reused, true);
    assert.match(a.token, /^appero-[0-9a-f]{32}$/);
    const doc = (await db.doc(`verifications/${ids.siteKey}`).get()).data();
    assert.equal(doc.tokenHash, hashToken(a.token));
    assert.equal(doc.tokenHash === a.token, false);
    assert.equal(tokenOf(doc.nonce, ids.siteKey), a.token);
    const c = await startVerification(db, { siteKey: ids.siteKey, origin: ids.origin, now: 1_000 + 15 * 86_400_000 });
    assert.notEqual(c.token, a.token); assert.equal(c.reused, false);
  });

  it('submit without file, without token, with wrong token', async () => {
    const site = createSite(); const ids = webIds(site.base);
    site.wellKnown = null;
    assert.equal((await processWebApp({ store, ids, fetchFn: site.fetchFn })).outcome, 'needs_verification');
    site.wellKnown = createSite().wellKnown;
    assert.deepEqual(await processWebApp({ store, ids, fetchFn: site.fetchFn }).then((r) => [r.outcome, r.reason]), ['verification_failed', 'no-verification']);
    await startVerification(db, { siteKey: ids.siteKey, origin: ids.origin });
    assert.deepEqual(await processWebApp({ store, ids, fetchFn: site.fetchFn }).then((r) => [r.outcome, r.reason]), ['verification_failed', 'missing-token']);
    site.wellKnown.verification = 'appero-00000000000000000000000000000000';
    assert.deepEqual(await processWebApp({ store, ids, fetchFn: site.fetchFn }).then((r) => [r.outcome, r.reason]), ['verification_failed', 'wrong-token']);
    assert.equal(await store.getApp(ids.appId), null);
  });

  it('a token issued for one site does not work on another', async () => {
    const { v } = await verifiedSite();
    const other = createSite({ base: 'https://evil.example.org/', token: v.token }); const ids = webIds(other.base);
    await startVerification(db, { siteKey: ids.siteKey, origin: ids.origin });
    assert.equal((await processWebApp({ store, ids, fetchFn: other.fetchFn })).reason, 'wrong-token');
  });
});

describe('submit_app pipeline', () => {
  it('creates an in_review app with checks, org and unique slug; resubmitting is idempotent', async () => {
    const { site, ids } = await verifiedSite();
    const r = await processWebApp({ store, ids, fetchFn: site.fetchFn });
    assert.equal(r.outcome, 'checked', JSON.stringify(r.check?.findings?.filter((f) => f.level === 'blocking')));
    assert.equal(r.status, 'in_review'); assert.equal(r.created, true);
    const app = await store.getApp(ids.appId);
    assert.equal(app.source.type, 'web'); assert.equal(app.source.origin, 'https://app.example.com');
    assert.match(app.source.manifestUrl, /manifest\.webmanifest$/);
    assert.equal(app.slug, 'respiro'); assert.equal(app.release.tag, '1.0.0'); assert.equal(app.orgId, 'web--app-example-com');
    assert.equal((await store.getOrg(ids.orgId)).type, 'web');
    const check = await store.lastCheck(ids.appId); assert.equal(check.result, 'pass');
    const again = await processWebApp({ store, ids, fetchFn: site.fetchFn });
    assert.equal(again.outcome, 'checked'); assert.equal(again.changed, false);

    // another site with the same app name gets -2
    const { site: s2, ids: i2 } = await verifiedSite({ base: 'https://two.example.net/' });
    const r2 = await processWebApp({ store, ids: i2, fetchFn: s2.fetchFn });
    assert.equal(r2.slug, 'respiro-2');
  });

  it('rejects an invalid appero.json against the schema and reports the findings', async () => {
    const { site, ids } = await verifiedSite();
    site.wellKnown.category = 'not-a-category'; site.wellKnown.surprise = true;
    const r = await processWebApp({ store, ids, fetchFn: site.fetchFn });
    assert.equal(r.status, 'rejected');
    assert.ok(r.check.findings.some((f) => f.id === 'appero.invalid' && /category/.test(f.evidence)));
    assert.ok(r.check.findings.some((f) => /surprise/.test(f.evidence)));
    // fix and resubmit: leaves rejected
    delete site.wellKnown.surprise; site.wellKnown.category = 'health-fitness';
    const fixed = await processWebApp({ store, ids, fetchFn: site.fetchFn });
    assert.equal(fixed.status, 'in_review', JSON.stringify(fixed).slice(0, 600));
  });

  it('rejects a url that does not match the submitted one', async () => {
    const { site, ids } = await verifiedSite();
    site.wellKnown.url = 'https://other.example.com/';
    const r = await processWebApp({ store, ids, fetchFn: site.fetchFn });
    assert.equal(r.status, 'rejected');
    assert.ok(r.check.findings.some((f) => f.id === 'appero.url-mismatch'));
  });

  it('rejects an unreachable app', async () => {
    const { site, ids } = await verifiedSite();
    site.overrides[site.base] = new Response('down', { status: 503 });
    const r = await processWebApp({ store, ids, fetchFn: site.fetchFn });
    assert.equal(r.status, 'rejected'); assert.ok(r.check.findings.some((f) => f.id === 'reach.status'));
  });

  it('respects the free app threshold', async () => {
    const { site, ids } = await verifiedSite();
    await db.doc('apps/web--app-example-com--other').set({ orgId: ids.orgId, status: 'in_review', slug: 'x', source: { type: 'web' } });
    const r = await processWebApp({ store, ids, fetchFn: site.fetchFn });
    assert.equal(r.outcome, 'quota');
    await db.doc(`orgs/${ids.orgId}`).set({ bonuses: [{ value: 1, reason: 't' }] });
    assert.equal((await processWebApp({ store, ids, fetchFn: site.fetchFn })).outcome, 'checked');
  });

  it('a version change that fails keeps the published app online (pendingRelease)', async () => {
    const { site, ids } = await verifiedSite();
    await processWebApp({ store, ids, fetchFn: site.fetchFn });
    await db.doc(`apps/${ids.appId}`).update({ status: 'published', 'review.decision': 'approved', 'review.publicNote': { it: 'ok', en: 'ok' }, 'review.notes': 'SECRET' });
    site.wellKnown.version = '1.1.0';
    site.overrides[`${site.base}manifest.webmanifest`] = null;
    const r = await processWebApp({ store, ids, fetchFn: site.fetchFn });
    assert.equal(r.status, 'published'); assert.equal(r.pendingRelease.tag, '1.1.0');
    const app = await store.getApp(ids.appId);
    assert.equal(app.release.tag, '1.0.0'); assert.equal(app.pendingRelease.result, 'fail');
    // get_status never leaks private review fields
    const st = await getAppStatus(store, ids.appId);
    assert.equal(JSON.stringify(st).includes('SECRET'), false);
    assert.deepEqual(st.publicNote, { it: 'ok', en: 'ok' });
    assert.equal(st.pendingRelease.tag, '1.1.0');
  });

  it('a reviewer rejection needs a new version', async () => {
    const { site, ids } = await verifiedSite();
    await processWebApp({ store, ids, fetchFn: site.fetchFn });
    await db.doc(`apps/${ids.appId}`).update({ status: 'rejected', 'review.decision': 'rejected' });
    assert.equal((await processWebApp({ store, ids, fetchFn: site.fetchFn })).outcome, 'needs_new_version');
    site.wellKnown.version = '1.0.1';
    assert.equal((await processWebApp({ store, ids, fetchFn: site.fetchFn })).status, 'in_review');
  });
});

describe('check_app', () => {
  it('checks the technical areas without a well-known file and writes nothing', async () => {
    const site = createSite(); site.wellKnown = null;
    const r = await checkLiveUrl(site.base, { fetchFn: site.fetchFn });
    assert.equal(r.ok, true); assert.equal(r.listingChecked, false);
    assert.equal(r.findings.filter((f) => f.level === 'blocking').length, 0);
    assert.equal((await db.collection('apps').get()).size, 0);
  });
  it('reports fixes for a broken app', async () => {
    const site = createSite(); site.wellKnown = null;
    site.overrides[site.base] = new Response('<html><body>hi</body></html>', { status: 200, headers: { 'content-type': 'text/html' } });
    const r = await checkLiveUrl(site.base, { fetchFn: site.fetchFn });
    assert.equal(r.result, 'fail');
    assert.ok(r.findings.every((f) => f.fix));
    assert.equal((await checkLiveUrl('http://example.com/', { fetchFn: site.fetchFn })).ok, false);
  });
});

describe('nightly re-check of web apps', () => {
  it('skips unchanged, re-checks on version change, flags a vanished published app', async () => {
    const { site, ids } = await verifiedSite();
    await processWebApp({ store, ids, fetchFn: site.fetchFn });
    assert.deepEqual(await recheckWebApps({ store, fetchFn: site.fetchFn, log: noLog }), { total: 1, unchanged: 1, rechecked: 0, errors: 0 });
    site.wellKnown.version = '2.0.0';
    assert.equal((await recheckWebApps({ store, fetchFn: site.fetchFn, log: noLog })).rechecked, 1);
    assert.equal((await store.getApp(ids.appId)).release.tag, '2.0.0');
    await db.doc(`apps/${ids.appId}`).update({ status: 'published' });
    site.wellKnown = null;
    await recheckWebApps({ store, fetchFn: site.fetchFn, log: noLog });
    const app = await store.getApp(ids.appId);
    assert.equal(app.status, 'published'); assert.equal(app.pendingRelease.result, 'fail');
  });
});

describe('rate limits', () => {
  it('counts per window and resets', async () => {
    const cfg = { limit: 2, windowMs: 1000 };
    assert.equal((await consume(db, 'k:a', cfg, 0)).ok, true);
    assert.equal((await consume(db, 'k:a', cfg, 10)).ok, true);
    const third = await consume(db, 'k:a', cfg, 20);
    assert.equal(third.ok, false); assert.ok(third.retryAfterSec >= 1);
    assert.equal((await consume(db, 'k:a', cfg, 1500)).ok, true);
  });
  it('is atomic under concurrency', async () => {
    const res = await Promise.all(Array.from({ length: 8 }, () => consume(db, 'k:b', { limit: 3, windowMs: 60_000 })));
    assert.equal(res.filter((r) => r.ok).length, 3);
  });
  it('enforces check_app per IP and submit_app per site; stores only a hash of the IP', async () => {
    const lim = LIMITS.check_app.perIp.limit;
    for (let i = 0; i < lim; i++) assert.equal(await enforce(db, 'check_app', { ip: '203.0.113.9' }), null);
    assert.match(await enforce(db, 'check_app', { ip: '203.0.113.9' }), /Rate limit/);
    assert.equal(await enforce(db, 'check_app', { ip: '203.0.113.10' }), null);
    const keys = (await db.collection('rateLimits').get()).docs.map((d) => d.id);
    assert.ok(keys.every((k) => !k.includes('203.0.113')));
    const site = LIMITS.submit_app.perSite.limit;
    for (let i = 0; i < site; i++) assert.equal(await enforce(db, 'submit_app', { ip: `198.51.100.${i}`, siteKey: 's1' }), null);
    assert.match(await enforce(db, 'submit_app', { ip: '198.51.100.99', siteKey: 's1' }), /site reached/);
  });
});

// AI review rounds against the Firestore emulator: policy, counters, dispatch, approval, publication, MCP integration.
import { describe, it, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import express from 'express';
import { handleMcp } from '../src/mcp.js';
import { createStore } from '../src/store.js';
import { onRoundUpdated, onAppUpdated } from '../src/reviewTriggers.js';
import { requestRound, resetRounds } from '../../../tools/lib/reviewRounds.js';
import { enqueueRounds, requestAndDispatch } from '../../../tools/review/enqueue.js';
import { publishRound, failRound, storagePath } from '../../../tools/review/publish.js';
import { testDb, clearDb, createSite } from './helpers.mjs';

let db;
before(() => { db = testDb(); });
beforeEach(async () => {
  await clearDb();
  await db.doc('config/store').set({ freeAppsDefault: 1, freeReviewRounds: 2, contentVersion: 1 });
  await db.doc('apps/acme--rev').set({ orgId: 'acme', status: 'in_review', url: 'https://x.example.com/', release: { tag: '1.0.0' }, listing: { name: 'Rev', iconUrl: 'https://x.example.com/icon.png' } });
});

const dispatcher = () => { const calls = []; const fn = async (workflow, inputs) => { calls.push({ workflow, inputs }); }; fn.calls = calls; return fn; };
const round = async (id) => (await db.doc(`apps/acme--rev/reviews/${id}`).get()).data();
const app = async () => (await db.doc('apps/acme--rev').get()).data();

describe('rounds: free allowance, approval, reset', () => {
  it('two free rounds run immediately, the third awaits approval, an admin approval starts it', async () => {
    const d = dispatcher();
    const a = await requestAndDispatch({ db, dispatch: d, appId: 'acme--rev', trigger: 'submit' });
    assert.deepEqual([a.created, a.status, a.roundId], [true, 'queued', 'r0001']);
    assert.deepEqual(d.calls, [{ workflow: 'ai-review.yml', inputs: { appId: 'acme--rev', roundId: 'r0001' } }]);
    assert.ok((await round('r0001')).dispatchedAt);
    assert.deepEqual((await round('r0001')).app, { name: 'Rev', iconUrl: 'https://x.example.com/icon.png' }, 'public listing snapshot on the round');
    assert.equal((await requestRound(db, 'acme--rev', { trigger: 'resubmit', changed: true })).reason, 'active');
    await db.doc('apps/acme--rev/reviews/r0001').update({ status: 'done' }); await db.doc('apps/acme--rev').update({ 'reviewRounds.latest.status': 'done', 'reviewRounds.latest.appVersion': '1.0.0' });
    await db.doc('apps/acme--rev').update({ 'release.tag': '1.0.1' });
    const b = await requestAndDispatch({ db, dispatch: d, appId: 'acme--rev', trigger: 'resubmit', changed: true });
    assert.deepEqual([b.status, b.cycleNumber], ['queued', 2]);
    await db.doc('apps/acme--rev/reviews/r0002').update({ status: 'done' }); await db.doc('apps/acme--rev').update({ 'reviewRounds.latest.status': 'done', 'release.tag': '1.0.2' });
    const c = await requestAndDispatch({ db, dispatch: d, appId: 'acme--rev', trigger: 'resubmit', changed: true });
    assert.deepEqual([c.created, c.status, c.free, c.roundId], [true, 'awaiting_approval', false, 'r0003']);
    assert.equal(d.calls.length, 2, 'the third round is not started');
    let a2 = await app();
    assert.deepEqual([a2.reviewRounds.used, a2.reviewRounds.freeLimit, a2.reviewRounds.total, a2.reviewRounds.latest.status], [3, 2, 3, 'awaiting_approval']);

    // not approved yet: nothing happens
    assert.equal((await onRoundUpdated({ db, dispatch: d, appId: 'acme--rev', roundId: 'r0003', before: await round('r0003'), after: await round('r0003') })).handled, false);
    // the admin panel sets approval
    const before = await round('r0003');
    await db.doc('apps/acme--rev/reviews/r0003').update({ approval: { by: 'adm', at: new Date() } });
    const r = await onRoundUpdated({ db, dispatch: d, appId: 'acme--rev', roundId: 'r0003', before, after: await round('r0003') });
    assert.deepEqual([r.handled, r.dispatched], [true, true]);
    assert.equal((await round('r0003')).status, 'queued');
    assert.equal((await app()).reviewRounds.latest.status, 'queued');
    assert.deepEqual(d.calls.at(-1).inputs, { appId: 'acme--rev', roundId: 'r0003' });
    // the approval update that we trigger ourselves does not loop
    assert.equal((await onRoundUpdated({ db, dispatch: d, appId: 'acme--rev', roundId: 'r0003', before: { ...before, approval: { by: 'adm' } }, after: await round('r0003') })).handled, false);

    // publication restarts the allowance, round numbers keep growing
    assert.equal((await onAppUpdated({ db, appId: 'acme--rev', before: { status: 'in_review' }, after: { status: 'in_review' } })).reset, false);
    assert.equal((await onAppUpdated({ db, appId: 'acme--rev', before: { status: 'in_review' }, after: { status: 'published' } })).reset, true);
    a2 = await app();
    assert.equal(a2.reviewRounds.used, 0); assert.ok(a2.reviewRounds.resetAt); assert.equal(a2.reviewRounds.total, 3);
    await db.doc('apps/acme--rev/reviews/r0003').update({ status: 'done' }); await db.doc('apps/acme--rev').update({ status: 'in_review', 'reviewRounds.latest.status': 'done', 'release.tag': '1.1.0' });
    const n = await requestRound(db, 'acme--rev', { trigger: 'resubmit', changed: true });
    assert.deepEqual([n.status, n.roundId, n.cycleNumber], ['queued', 'r0004', 1]);
  });

  it('freeReviewRounds in config/store changes the allowance', async () => {
    await db.doc('config/store').update({ freeReviewRounds: 0 });
    assert.equal((await requestRound(db, 'acme--rev', { trigger: 'submit' })).status, 'awaiting_approval');
  });

  it('resetRounds on an app that never had a round is harmless and idempotent', async () => {
    await resetRounds(db, 'acme--rev'); await resetRounds(db, 'acme--rev');
    assert.equal((await app()).reviewRounds.used, 0);
  });

  it('a failed round gives the free round back; concurrent requests create only one round', async () => {
    const [x, y] = await Promise.all([requestRound(db, 'acme--rev', { trigger: 'submit' }), requestRound(db, 'acme--rev', { trigger: 'submit' })]);
    assert.equal([x, y].filter((r) => r.created).length, 1);
    assert.equal((await app()).reviewRounds.used, 1);
    await failRound({ db, appId: 'acme--rev', roundId: 'r0001', reason: 'revisore AI non configurato' });
    assert.deepEqual([(await round('r0001')).status, (await round('r0001')).failReason], ['failed', 'revisore AI non configurato']);
    const a = await app(); assert.deepEqual([a.reviewRounds.used, a.reviewRounds.latest.status], [0, 'failed']);
  });

  it('the sweep (nightly / discovery) creates the round for apps in review, never twice, and re-dispatches lost ones', async () => {
    await db.doc('apps/acme--pub').set({ orgId: 'acme', status: 'published', release: { tag: '1' } });
    const d = dispatcher();
    const s1 = await enqueueRounds({ db, dispatch: d });
    assert.deepEqual([s1.checked, s1.created], [1, 1]);
    assert.equal((await enqueueRounds({ db, dispatch: d })).created, 0);
    assert.equal(d.calls.length, 1);
    // dispatch got lost long ago
    await db.doc('apps/acme--rev/reviews/r0001').update({ dispatchedAt: new Date(Date.now() - 3 * 3600_000) });
    assert.equal((await enqueueRounds({ db, dispatch: d })).redispatched, 1);
    assert.equal(d.calls.length, 2);
    // no token configured: the round stays queued, nothing breaks
    await db.doc('apps/acme--rev/reviews/r0001').update({ dispatchedAt: null });
    assert.equal((await enqueueRounds({ db, dispatch: null })).errors, 0);
  });
});

describe('publishRound (job 2)', () => {
  const fakeBucket = () => { const files = new Map(); return { files, file: (p) => ({ save: async (buf, opts) => { files.set(p, { size: buf.length, opts }); } }) }; };
  const jpeg = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff]), Buffer.alloc(500)]);
  function writeResult(extra = {}) {
    const dir = mkdtempSync(path.join(tmpdir(), 'appero-pub-'));
    writeFileSync(path.join(dir, '01-home-mobile.jpg'), jpeg);
    writeFileSync(path.join(dir, '02-evil.jpg'), Buffer.from('<html>not an image</html>'));
    const result = {
      schemaVersion: 1, ok: true, model: 'claude-sonnet-5-5', appVersion: '1.0.0', injectionSuspected: true,
      usage: { calls: 3, inputTokens: 100, outputTokens: 50, cacheReadTokens: 0, cacheCreationTokens: 0, estimatedCostUsd: 0.01, tokenCap: 800000, capReached: false },
      results: [
        { id: 'ETI-01', area: 'ETI', outcome: 'pass', confidence: 0.9, rationale: { it: 'ok', en: 'ok' }, evidence: [] },
        { id: 'PRIV-CK-05', area: 'PRIV', outcome: 'improve', confidence: 0.8, rationale: { it: 'Rifiuta piccolo', en: 'Small reject' }, evidence: [{ type: 'screenshot', ref: '01-home-mobile.jpg', note: 'banner' }] },
      ],
      areaScores: { ETI: 100, PRIV: 1 }, overall: 1, counts: { pass: 99 },
      summary: { it: 'Bene', en: 'Good' },
      screenshots: [
        { name: '01-home-mobile.jpg', viewport: 'mobile-390', caption: 'Home', width: 390, height: 844, bytes: jpeg.length },
        { name: '02-evil.jpg', viewport: 'mobile-390', caption: 'Not a jpeg', bytes: 25 },
        { name: '03-missing.jpg', viewport: 'mobile-390', caption: 'Missing', bytes: 10 },
      ],
      inventory: { thirdPartyHosts: [] }, privateNotes: { rawBatches: [] }, ...extra,
    };
    writeFileSync(path.join(dir, 'result.json'), JSON.stringify(result));
    return dir;
  }
  beforeEach(async () => { await requestRound(db, 'acme--rev', { trigger: 'submit' }); });

  it('validates, uploads only real JPEG screenshots under reviews/{appId}/{roundId}/, recomputes scores, keeps private notes apart', async () => {
    const dir = writeResult(); const bucket = fakeBucket();
    const r = await publishRound({ db, bucket, appId: 'acme--rev', roundId: 'r0001', resultPath: path.join(dir, 'result.json'), shotDir: dir });
    assert.deepEqual([r.status, r.screenshots], ['done', 1]);
    assert.deepEqual([...bucket.files.keys()], [storagePath('acme--rev', 'r0001', '01-home-mobile.jpg')]);
    assert.equal([...bucket.files.values()][0].opts.contentType, 'image/jpeg');
    const d = await round('r0001');
    assert.deepEqual(d.app, { name: 'Rev', iconUrl: 'https://x.example.com/icon.png' });
    assert.equal(d.status, 'done'); assert.equal(d.model, 'claude-sonnet-5-5'); assert.equal(d.usage.calls, 3);
    assert.equal(d.overall, 93, 'overall recomputed from the results, not trusted from the file');
    assert.deepEqual(d.counts, { pass: 1, improve: 1, blocking: 0, tip: 0, not_applicable: 0, needs_human: 0 });
    assert.equal(d.screenshots.length, 1); assert.equal(d.screenshots[0].path, 'reviews/acme--rev/r0001/01-home-mobile.jpg');
    assert.equal(d.privateNotes, undefined); assert.equal(d.injectionSuspected, undefined);
    const priv = (await db.doc('apps/acme--rev/reviews/r0001/private/admin').get()).data();
    assert.equal(priv.injectionSuspected, true);
    assert.equal((await app()).reviewRounds.latest.status, 'done');
  });

  it('a tampered or missing result marks the round failed and gives the round back', async () => {
    const dir = writeResult({ results: [{ id: 'ETI-01', area: 'ETI', outcome: 'publish_app', confidence: 1, rationale: { it: 'x', en: 'x' }, evidence: [] }] });
    const r = await publishRound({ db, bucket: fakeBucket(), appId: 'acme--rev', roundId: 'r0001', resultPath: path.join(dir, 'result.json'), shotDir: dir });
    assert.equal(r.status, 'failed');
    assert.equal((await round('r0001')).status, 'failed');
    assert.equal((await app()).reviewRounds.used, 0);
    await requestRound(db, 'acme--rev', { trigger: 'resubmit', changed: true });
    const none = await publishRound({ db, bucket: fakeBucket(), appId: 'acme--rev', roundId: 'r0002', resultPath: '/nonexistent/result.json', shotDir: dir });
    assert.equal(none.status, 'failed');
  });

  it('"revisore AI non configurato" is stored as the failure reason', async () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'appero-pub-'));
    writeFileSync(path.join(dir, 'result.json'), JSON.stringify({ schemaVersion: 1, ok: false, failReason: 'revisore AI non configurato' }));
    await publishRound({ db, bucket: fakeBucket(), appId: 'acme--rev', roundId: 'r0001', resultPath: path.join(dir, 'result.json'), shotDir: dir });
    const d = await round('r0001'); assert.deepEqual([d.status, d.failReason], ['failed', 'revisore AI non configurato']);
  });
});

describe('MCP integration (submit_app starts the round, get_status reports it)', () => {
  let server; let endpoint; let site; let dispatched; let id = 0;
  before(async () => {
    const store = createStore(db);
    const a = express(); a.use(express.json());
    a.all('/mcp', (req, res) => handleMcp(req, res, { store, fetchFn: (u, i) => site.fetchFn(u, i), githubFetch: async () => new Response('{}', { status: 404 }), dispatchReview: async (w, i) => { dispatched.push({ w, i }); } }));
    await new Promise((r) => { server = a.listen(0, '127.0.0.1', r); });
    endpoint = `http://127.0.0.1:${server.address().port}/mcp`;
  });
  after(() => server.close());
  beforeEach(() => { dispatched = []; site = createSite(); site.wellKnown = null; });
  const call = async (name, args = {}) => {
    const res = await fetch(endpoint, { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream', 'x-forwarded-for': `203.0.113.${(id % 200) + 1}, 10.0.0.1` }, body: JSON.stringify({ jsonrpc: '2.0', id: ++id, method: 'tools/call', params: { name, arguments: args } }) });
    const body = await res.json(); const text = body.result?.content?.[0]?.text; return { data: JSON.parse(text), text };
  };

  it('first submit: round 1 of 2 starts and is dispatched; unchanged resubmit spends nothing; new versions use round 2, then wait for approval', async () => {
    const v = await call('start_verification', { url: site.base });
    site.wellKnown = { ...createSite().wellKnown, verification: v.data.file.verification, version: '1.0.0' };
    const s1 = await call('submit_app', { url: site.base });
    assert.equal(s1.data.status, 'in_review');
    assert.deepEqual([s1.data.review.started, s1.data.review.round, s1.data.review.freeLimit], [true, 1, 2], s1.text);
    assert.equal(dispatched.length, 1); assert.equal(dispatched[0].w, 'ai-review.yml');
    const appId = dispatched[0].i.appId;

    const st = await call('get_status', { url: site.base });
    assert.deepEqual(st.data.reviewRounds, { used: 1, freeLimit: 2, freeLeft: 1, awaitingApproval: false, latestStatus: 'queued' });
    assert.equal(st.data.reportUrl.it, `https://pzero.github.io/APPero/it/report/${appId}/`);
    assert.equal(st.data.latestReview, null);

    const again = await call('submit_app', { url: site.base });
    assert.equal(again.data.review.started, false); assert.match(again.data.review.message, /already running|waiting/);
    await db.doc(`apps/${appId}/reviews/r0001`).update({ status: 'done', overall: 88, counts: { pass: 5 }, summary: { it: 'Bene', en: 'Good' } });
    await db.doc(`apps/${appId}`).update({ 'reviewRounds.latest.status': 'done' });
    const same = await call('submit_app', { url: site.base });
    assert.match(same.data.review.message, /Nothing changed/); assert.equal(dispatched.length, 1);
    assert.equal((await call('get_status', { url: site.base })).data.latestReview.overall, 88);

    site.wellKnown = { ...site.wellKnown, version: '1.0.1' };
    const s2 = await call('submit_app', { url: site.base });
    assert.deepEqual([s2.data.review.started, s2.data.review.round], [true, 2]);
    await db.doc(`apps/${appId}/reviews/r0002`).update({ status: 'done' }); await db.doc(`apps/${appId}`).update({ 'reviewRounds.latest.status': 'done' });
    site.wellKnown = { ...site.wellKnown, version: '1.0.2' };
    const s3 = await call('submit_app', { url: site.base });
    assert.deepEqual([s3.data.review.started, s3.data.review.awaitingApproval, s3.data.review.round], [false, true, 3]);
    assert.match(s3.data.review.message, /first 2 review rounds are free/); assert.match(s3.data.review.message, /as soon as possible/);
    assert.equal(dispatched.length, 2);
    const st3 = await call('get_status', { url: site.base });
    assert.equal(st3.data.reviewRounds.awaitingApproval, true); assert.match(st3.data.next, /approval/);
  });
});

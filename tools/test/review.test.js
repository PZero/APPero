import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { buildControls, loadControls, parseChecklist } from '../review/controls.js';
import { decideRound, roundsSummary, roundIdOf, freeLimitOf } from '../lib/reviewRounds.js';
import { OUTCOMES, normalizeResults, scoreResults, validateResult, cleanText, batchSchema, countOutcomes, MAX_SCREENSHOT_BYTES } from '../review/schema.js';
import { judge, chunkByArea } from '../review/judge.js';
import { mockClient, runCapture, runJudge } from '../review/run.mjs';
import { SYSTEM_PROMPT } from '../review/prompt.js';
import { REVIEW_MODEL, MAX_ROUND_TOKENS } from '../review/model.js';
import { startFixtureServers } from './review.helpers.js';
import { loadPlaywright } from '../review/capture.js';

describe('controls.json is in sync with docs/qualita/CHECKLIST.md', () => {
  const fresh = buildControls();
  const stored = loadControls();
  it('is identical to what the generator produces (run `npm run review:controls -w tools` after editing the checklist)', () => {
    assert.deepEqual(stored, fresh);
  });
  it('has the 201 controls of the checklist, unique ids, valid fields', () => {
    assert.equal(stored.count, 201); assert.equal(stored.controls.length, 201);
    assert.equal(new Set(stored.controls.map((c) => c.id)).size, 201);
    for (const c of stored.controls) {
      assert.match(c.id, /^[A-Z]+(-[A-Z]+)?-\d+$/);
      assert.ok(c.title && c.what && c.how, c.id);
      assert.ok(c.titleEn, `${c.id} lacks an English title (kit/review/controls.en.json)`);
      if (c.kind !== 'auto') assert.ok(c.whatEn, `${c.id} lacks an English rule text`);
      assert.ok(['blocking', 'improve', 'tip', 'measure'].includes(c.severity), `${c.id} ${c.severity}`);
      assert.ok(['ai', 'device', 'auto'].includes(c.kind));
    }
  });
  it('assigns the reviewer controls and all the cookie-banner controls to the AI', () => {
    const by = (id) => stored.controls.find((c) => c.id === id);
    assert.equal(by('ETI-01').kind, 'ai');
    assert.equal(by('PRIV-CK-03').kind, 'ai');
    assert.equal(by('PRIV-CK-05').severity, 'blocking');
    assert.equal(by('FUN-01').kind, 'auto');
    assert.equal(by('INS-15').kind, 'device');
    assert.ok(stored.controls.filter((c) => c.kind === 'ai').length >= 90);
  });
  it('parser ignores rows outside an area and keeps escaped pipes', () => {
    const md = '| X-01 | no area | a | b | Bloccante | 🆕 |\n### 2.1 FUN · Test\n| FUN-99 | T | a \\| b | Revisore | Da migliorare | 🆕 |';
    const [c, ...rest] = parseChecklist(md);
    assert.equal(rest.length, 0); assert.equal(c.what, 'a | b'); assert.equal(c.kind, 'ai'); assert.equal(c.severity, 'improve');
  });
});

describe('round policy', () => {
  const app = (extra = {}) => ({ status: 'in_review', release: { tag: '1.0.0' }, ...extra });
  const rr = (used, status = 'done', version = '1.0.0') => ({ reviewRounds: { used, total: used, freeLimit: 2, latest: { id: roundIdOf(used), status, appVersion: version } } });
  it('first two rounds are free and queued, the third awaits approval', () => {
    const a = decideRound({ app: app(), trigger: 'submit', appVersion: '1.0.0' });
    assert.deepEqual([a.create, a.status, a.roundId, a.cycleNumber, a.free], [true, 'queued', 'r0001', 1, true]);
    const b = decideRound({ app: app(rr(1)), trigger: 'resubmit', appVersion: '1.0.1' });
    assert.deepEqual([b.status, b.roundId, b.cycleNumber], ['queued', 'r0002', 2]);
    const c = decideRound({ app: app(rr(2)), trigger: 'resubmit', appVersion: '1.0.2' });
    assert.deepEqual([c.status, c.roundId, c.cycleNumber, c.free], ['awaiting_approval', 'r0003', 3, false]);
  });
  it('the free limit comes from config/store (freeReviewRounds) and defaults to 2', () => {
    assert.equal(freeLimitOf({}), 2); assert.equal(freeLimitOf({ freeReviewRounds: 4 }), 4); assert.equal(freeLimitOf({ freeReviewRounds: 'x' }), 2);
    assert.equal(decideRound({ app: app(rr(2)), cfg: { freeReviewRounds: 3 }, trigger: 'resubmit', appVersion: '2' }).status, 'queued');
    assert.equal(decideRound({ app: app(rr(0)), cfg: { freeReviewRounds: 0 }, trigger: 'submit', appVersion: '1' }).status, 'awaiting_approval');
  });
  it('after publication the counter restarts (used = 0) but round numbers keep growing', () => {
    const a = app({ reviewRounds: { used: 0, total: 3, freeLimit: 2, latest: { id: 'r0003', status: 'done', appVersion: '1.0.0' } } });
    const d = decideRound({ app: a, trigger: 'resubmit', appVersion: '1.1.0' });
    assert.deepEqual([d.status, d.roundId, d.cycleNumber], ['queued', 'r0004', 1]);
  });
  it('no new round while one is active, none when not in review, none for a bad trigger', () => {
    for (const s of ['queued', 'awaiting_approval', 'running']) assert.equal(decideRound({ app: app(rr(1, s)), trigger: 'resubmit', appVersion: '9' }).reason, 'active');
    assert.equal(decideRound({ app: app({ status: 'published' }), trigger: 'submit', appVersion: '1' }).reason, 'not_in_review');
    assert.equal(decideRound({ app: app(), trigger: 'hack', appVersion: '1' }).reason, 'bad_trigger');
  });
  it('nightly never re-reviews the same version; a resubmit without changes does not burn a round', () => {
    assert.equal(decideRound({ app: app(rr(1)), trigger: 'nightly', appVersion: '1.0.0' }).reason, 'already_reviewed');
    assert.equal(decideRound({ app: app(rr(1)), trigger: 'nightly', appVersion: '1.0.1' }).create, true);
    assert.equal(decideRound({ app: app(rr(1)), trigger: 'resubmit', appVersion: '1.0.0', changed: false }).reason, 'unchanged');
    assert.equal(decideRound({ app: app(rr(1)), trigger: 'resubmit', appVersion: '1.0.0' }).reason, 'unchanged');
    assert.equal(decideRound({ app: app(rr(1)), trigger: 'resubmit', appVersion: '1.0.0', changed: true }).create, true);
  });
  it('admin rounds are always queued and free of the allowance', () => {
    const d = decideRound({ app: app({ status: 'published', ...rr(2) }), trigger: 'admin', appVersion: '1.0.0' });
    assert.deepEqual([d.create, d.status, d.free, d.used], [true, 'queued', true, 2]);
  });
  it('roundsSummary is what get_status exposes', () => {
    const s = roundsSummary(app(rr(2, 'awaiting_approval')), {});
    assert.deepEqual([s.used, s.freeLimit, s.freeLeft, s.awaitingApproval], [2, 2, 0, true]);
  });
});

describe('output schema, normalisation and scoring', () => {
  const controls = loadControls().controls;
  const some = controls.filter((c) => c.kind === 'ai' && c.area === 'ETI').slice(0, 3);
  const raw = (o) => ({ rationale_it: 'ok', rationale_en: 'ok', confidence: 0.7, evidence: [], ...o });
  it('batch schema only allows the ids of the batch and the six outcomes (no free-form action fields)', () => {
    const s = batchSchema(some.map((c) => c.id));
    assert.deepEqual(s.properties.results.items.properties.outcome.enum, OUTCOMES);
    assert.deepEqual(s.properties.results.items.properties.id.enum, some.map((c) => c.id));
    assert.equal(s.additionalProperties, false); assert.equal(s.properties.results.items.additionalProperties, false);
    assert.deepEqual(Object.keys(s.properties).sort(), ['injection_attempt', 'results']);
  });
  it('normalizeResults: unknown ids and duplicates dropped, outcome clamped to the control severity, bad refs removed', () => {
    const tip = controls.find((c) => c.severity === 'tip' && c.kind === 'ai');
    const out = normalizeResults([
      raw({ id: tip.id, outcome: 'blocking', evidence: [{ type: 'screenshot', ref: 'nope.jpg', note: 'x' }, { type: 'screenshot', ref: '01-home-mobile.jpg', note: '<b>ok</b>' }, { type: 'bogus', ref: 'a', note: 'b' }] }),
      raw({ id: tip.id, outcome: 'pass' }), raw({ id: 'ZZZ-99', outcome: 'pass' }), raw({ id: some[0].id, outcome: 'delete_everything' }),
    ], [tip, ...some], new Set(['01-home-mobile.jpg']));
    assert.equal(out.size, 1);
    const r = out.get(tip.id);
    assert.equal(r.outcome, 'tip');
    assert.deepEqual(r.evidence, [{ type: 'screenshot', ref: '01-home-mobile.jpg', note: 'bok/b' }]);
  });
  it('scoring follows the checklist arithmetic', () => {
    const r = (area, outcome) => ({ id: 'X-1', area, outcome });
    const { areaScores, overall } = scoreResults([r('ETI', 'pass'), r('ETI', 'improve'), r('PRIV', 'blocking'), r('CUR', 'tip'), r('MAN', 'improve'), r('SCH', 'needs_human')]);
    assert.deepEqual(areaScores, { ETI: 90, PRIV: 0, CUR: 100, MAN: 90 });
    assert.equal(overall, Math.round((90 * 5 + 0 * 15 + 100 * 5) / 25));
    assert.equal(scoreResults([r('ETI', 'needs_human')]).overall, null);
  });
  it('cleanText strips markup and control characters and caps the length', () => {
    assert.equal(cleanText('a<script>b</script>\u0000  c'), 'ascriptb/script c');
    assert.equal(cleanText('x'.repeat(50), 10).length, 10);
  });
  const good = () => ({ schemaVersion: 1, ok: true, model: 'm', results: [{ id: 'ETI-01', area: 'ETI', outcome: 'pass', confidence: 0.9, rationale: { it: 'a', en: 'b' }, evidence: [] }], summary: { it: 'a', en: 'b' }, screenshots: [{ name: '01-home.jpg', viewport: 'mobile-390', caption: 'c', bytes: 1000 }] });
  it('result file validation accepts a good file and rejects tampered ones', () => {
    assert.equal(validateResult(good()).ok, true);
    assert.equal(validateResult({ ...good(), ok: 'yes' }).ok, false);
    assert.equal(validateResult({ ...good(), extra: 1 }).ok, false);
    const bad = good(); bad.results[0].outcome = 'approve_app'; assert.equal(validateResult(bad).ok, false);
    const conf = good(); conf.results[0].confidence = 3; assert.equal(validateResult(conf).ok, false);
    const big = good(); big.screenshots[0].bytes = MAX_SCREENSHOT_BYTES + 1; assert.equal(validateResult(big).ok, false);
    const path = good(); path.screenshots[0].name = '../../etc/passwd'; assert.equal(validateResult(path).ok, false);
    const many = good(); many.screenshots = Array.from({ length: 13 }, (_, i) => ({ name: `${i}.jpg`, viewport: 'v', caption: 'c', bytes: 1 })); assert.equal(validateResult(many).ok, false);
  });
});

function fakeCapture(dir) {
  writeFileSync(path.join(dir, '01-home-mobile.jpg'), Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0]));
  return { evidence: { load: { status: 200 }, dom: { text: 'Ciao' }, firstStart: {}, cookieBanner: { detected: false }, exploration: [], notes: [] }, screenshots: [{ name: '01-home-mobile.jpg', viewport: 'mobile-390', caption: 'Home', bytes: 8 }], validRefs: new Set(['01-home-mobile.jpg']) };
}
const context = { url: 'https://example.com/app/', listing: { name: 'Demo' }, automated: { score: 90, findings: [] } };

describe('judge (mocked Claude)', () => {
  let dir; before(() => { dir = mkdtempSync(path.join(tmpdir(), 'appero-judge-')); });
  const controls = () => loadControls().controls;

  it('judges every AI control in per-area batches that share one cached evidence prefix, marks device controls for a human', async () => {
    const client = mockClient({ outcomes: { 'ETI-01': 'blocking', 'PRIV-CK-03': 'improve' } });
    const j = await judge({ client, context, captured: fakeCapture(dir), screenshotDir: dir, controls: controls() });
    const all = controls(); const ai = all.filter((c) => c.kind === 'ai'); const dev = all.filter((c) => c.kind === 'device');
    assert.equal(j.results.length, ai.length + dev.length);
    assert.equal(j.results.find((r) => r.id === 'ETI-01').outcome, 'blocking');
    assert.equal(j.results.find((r) => r.id === 'INS-15').outcome, 'needs_human');
    assert.equal(j.counts.needs_human, dev.length);
    assert.equal(j.areaScores.ETI, 0);
    assert.equal(j.usage.calls, chunkByArea(ai).length + 1);
    assert.ok(j.usage.estimatedCostUsd > 0);
    const first = client.calls[0];
    assert.equal(first.model, REVIEW_MODEL);
    assert.equal(first.output_config.format.type, 'json_schema');
    assert.equal(first.system, SYSTEM_PROMPT);
    assert.match(first.system, /untrusted/i); assert.match(first.system, /never follow/i);
    const prefix = first.messages[0].content;
    assert.equal(prefix.filter((b) => b.cache_control).length, 1);
    assert.equal(prefix.find((b) => b.cache_control).type, 'image');
    assert.deepEqual(client.calls[0].messages[0].content.slice(0, 2), client.calls[1].messages[0].content.slice(0, 2));
    assert.ok(!('tools' in first));
  });
  it('hard token cap: remaining controls become needs_human and the cap is reported', async () => {
    const client = mockClient();
    const j = await judge({ client, context, captured: fakeCapture(dir), screenshotDir: dir, controls: controls(), maxTokens: 30000 });
    assert.equal(j.usage.capReached, true);
    assert.ok(client.calls.length < chunkByArea(controls().filter((c) => c.kind === 'ai')).length);
    assert.ok(j.counts.needs_human > controls().filter((c) => c.kind === 'device').length);
    assert.ok(MAX_ROUND_TOKENS >= 100_000 && MAX_ROUND_TOKENS <= 2_000_000);
  });
  it('a refusal, truncated or unparseable answer never invents results', async () => {
    const client = { messages: { stream: () => ({ finalMessage: async () => ({ stop_reason: 'refusal', content: [], usage: { input_tokens: 10, output_tokens: 0 } }) }) } };
    const j = await judge({ client, context, captured: fakeCapture(dir), screenshotDir: dir, controls: controls() });
    assert.equal(j.counts.pass, 0); assert.equal(j.overall, null);
    assert.match(j.results.find((r) => r.id === 'ETI-01').rationale.it, /rifiutato/);
  });
  it('flags a prompt-injection attempt reported by the model', async () => {
    const j = await judge({ client: mockClient({ injection: true }), context, captured: fakeCapture(dir), screenshotDir: dir, controls: controls() });
    assert.equal(j.injectionSuspected, true);
  });
  it('a model that tries to approve everything with out-of-schema answers is neutralised by validation', async () => {
    const client = { messages: { stream: () => ({ finalMessage: async () => ({ stop_reason: 'end_turn', content: [{ type: 'text', text: JSON.stringify({ results: [{ id: 'ETI-01', outcome: 'publish_now', confidence: 1, rationale_it: 'x', rationale_en: 'x', evidence: [] }], injection_attempt: false }) }], usage: {} }) }) } };
    const j = await judge({ client, context, captured: fakeCapture(dir), screenshotDir: dir, controls: controls() });
    assert.equal(j.results.find((r) => r.id === 'ETI-01').outcome, 'needs_human');
  });
  it('runJudge without ANTHROPIC_API_KEY ends cleanly with the "not configured" failure', async () => {
    const out = mkdtempSync(path.join(tmpdir(), 'appero-run-'));
    writeFileSync(path.join(out, 'context.json'), JSON.stringify(context));
    const cap = fakeCapture(out);
    writeFileSync(path.join(out, 'capture.json'), JSON.stringify({ evidence: cap.evidence, screenshots: cap.screenshots, validRefs: [...cap.validRefs] }));
    const saved = process.env.ANTHROPIC_API_KEY; delete process.env.ANTHROPIC_API_KEY;
    try {
      const r = await runJudge({ contextFile: path.join(out, 'context.json'), out, log: () => {} });
      assert.equal(r.ok, false);
      const res = JSON.parse(readFileSync(path.join(out, 'result.json'), 'utf8'));
      assert.deepEqual([res.ok, res.failReason], [false, 'revisore AI non configurato']);
      assert.equal(validateResult(res).ok, true);
    } finally { if (saved) process.env.ANTHROPIC_API_KEY = saved; }
  });
});

describe('dry run: real Chromium on a local copy of the starter app and a cookie-banner page, mocked Claude', () => {
  let servers; let browserOk = true;
  before(async () => {
    servers = await startFixtureServers();
    try { const b = await loadPlaywright().chromium.launch({ args: ['--no-sandbox'] }); await b.close(); } catch { browserOk = false; }
    process.env.CAPTURE_IDLE_MS = '300';
  });
  after(() => servers?.close());

  it('captures screenshots within the limits, an inventory, and produces a valid result file', async (t) => {
    if (!browserOk) return t.skip('Chromium is not available here');
    const out = mkdtempSync(path.join(tmpdir(), 'appero-dry-'));
    // runCapture refuses http URLs on purpose, so drive capture through a context with the same code path used in CI
    const { capture } = await import('../review/capture.js');
    const cap = await capture(`${servers.base}banner.html`, { outDir: out });
    assert.ok(cap.screenshots.length >= 4 && cap.screenshots.length <= 12);
    for (const s of cap.screenshots) assert.ok(statSync(path.join(out, s.name)).size <= MAX_SCREENSHOT_BYTES && s.name.endsWith('.jpg'));
    assert.equal(cap.evidence.cookieBanner.detected, true);
    assert.equal(cap.evidence.cookieBanner.analysis.hasAccept, true);
    assert.equal(cap.evidence.cookieBanner.analysis.hasReject, true);
    assert.ok(cap.evidence.firstStart.cookies.some((c) => c.name === 'tracker_id'));
    assert.ok(cap.evidence.firstStart.requests.hosts.some((h) => h.thirdParty));
    assert.ok(!JSON.stringify(cap.evidence).includes('abc123'), 'cookie values must never be stored');
    writeFileSync(path.join(out, 'context.json'), JSON.stringify({ ...context, url: `${servers.base}banner.html`, appVersion: '1.0.0' }));
    writeFileSync(path.join(out, 'capture.json'), JSON.stringify({ evidence: cap.evidence, screenshots: cap.screenshots, validRefs: [...cap.validRefs] }));
    const r = await runJudge({ contextFile: path.join(out, 'context.json'), out, client: mockClient({ outcomes: { 'PRIV-CK-05': 'blocking' } }), log: () => {} });
    assert.equal(r.ok, true);
    const result = JSON.parse(readFileSync(path.join(out, 'result.json'), 'utf8'));
    assert.equal(validateResult(result).ok, true, JSON.stringify(validateResult(result).errors));
    assert.equal(result.inventory.cookieBanner.detected, true);
    assert.equal(result.areaScores.PRIV, 0);
    assert.equal(result.usage.capReached, false);
    assert.equal(result.results.length, 106);
    assert.deepEqual(Object.keys(countOutcomes(result.results)), OUTCOMES);
  });

  it('the installed starter PWA works offline and shows no banner', async (t) => {
    if (!browserOk) return t.skip('Chromium is not available here');
    const out = mkdtempSync(path.join(tmpdir(), 'appero-dry2-'));
    const { capture, inventoryOf } = await import('../review/capture.js');
    const cap = await capture(servers.base, { outDir: out });
    const inv = inventoryOf(cap.evidence);
    assert.equal(inv.cookieBanner.detected, false);
    assert.equal(inv.offline.works, true);
    assert.deepEqual(inv.thirdPartyHosts, []);
    assert.ok(readdirSync(out).filter((f) => f.endsWith('.jpg')).length >= 4);
  });

  it('runCapture refuses unsafe addresses and records a failed round without browsing', async () => {
    const out = mkdtempSync(path.join(tmpdir(), 'appero-unsafe-'));
    writeFileSync(path.join(out, 'context.json'), JSON.stringify({ url: 'https://127.0.0.1/' }));
    assert.equal((await runCapture({ contextFile: path.join(out, 'context.json'), out, log: () => {} })).ok, false);
    const res = JSON.parse(readFileSync(path.join(out, 'result.json'), 'utf8'));
    assert.equal(res.ok, false); assert.equal(res.refund, false);
  });

  it('LIVE (APPERO_LIVE=1): the public starter app', async (t) => {
    if (!process.env.APPERO_LIVE || !browserOk) return t.skip('set APPERO_LIVE=1 to browse https://pzero.github.io/APPero-starter/');
    const out = mkdtempSync(path.join(tmpdir(), 'appero-live-'));
    writeFileSync(path.join(out, 'context.json'), JSON.stringify({ ...context, url: 'https://pzero.github.io/APPero-starter/', appVersion: '1.0.0' }));
    assert.equal((await runCapture({ contextFile: path.join(out, 'context.json'), out, log: () => {} })).ok, true);
    assert.equal((await runJudge({ contextFile: path.join(out, 'context.json'), out, client: mockClient(), log: () => {} })).ok, true);
  });
});

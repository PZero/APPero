// Web entrance: check, verify, submit, re-check and status for apps hosted on any https site.
import { runChecks } from '../../../tools/lib/checks.js';
import { fetchChain } from '../../../tools/lib/http.js';
import { finding, summarize, RULES_VERSION } from '../../../tools/lib/findings.js';
import { buildListing, decideStatus, isPublicChange, same } from '../../../tools/lib/appdoc.js';
import { webIds, parseAppUrl, sameAppUrl, chooseWebSlug } from './ids.js';
import { checkToken, startVerification } from './verification.js';
import { MAX_REDIRECTS } from './ssrf.js';
import { roundsSummary } from '../../../tools/lib/reviewRounds.js';

const SITE = 'https://pzero.github.io/APPero/';

const ACTIVE = ['checking', 'in_review', 'published'];
const WELL_KNOWN = '/.well-known/appero.json';
const PUBLIC_NOTE_FIELDS = ['it', 'en'];

/** Fetches the well-known file. Returns { state: 'ok'|'missing'|'error', text?, detail? }. */
export async function fetchWellKnown(origin, { fetchFn }) {
  const target = `${origin}${WELL_KNOWN}`;
  const r = await fetchChain(target, { fetchFn, maxRedirects: MAX_REDIRECTS, readBody: true, maxBytes: 200_000 });
  if (r.error) return { state: 'error', detail: r.error };
  if (new URL(r.finalUrl).origin !== origin) return { state: 'error', detail: `the file redirects to another origin (${new URL(r.finalUrl).origin}); it must be served by ${origin} itself` };
  if (r.status === 404 || r.status === 410) return { state: 'missing', detail: `HTTP ${r.status}` };
  if (!r.ok) return { state: 'error', detail: `HTTP ${r.status}` };
  return { state: 'ok', text: r.body };
}

const trim = (s, n = 400) => (typeof s === 'string' && s.length > n ? `${s.slice(0, n)}...` : s);

/** Compact, AI-friendly view of a check result. */
export function summarizeResult(r, { maxFindings = 40 } = {}) {
  return {
    result: r.result, score: r.score, blocking: r.blocking, rulesVersion: r.rulesVersion ?? RULES_VERSION,
    areas: Object.fromEntries(Object.entries(r.areas).map(([k, v]) => [k, v.score])),
    findings: [...r.findings]
      .sort((a, b) => ['blocking', 'improve', 'tip'].indexOf(a.level) - ['blocking', 'improve', 'tip'].indexOf(b.level))
      .slice(0, maxFindings)
      .map((f) => ({ id: f.id, level: f.level, area: f.area, title: f.title, why: f.why, evidence: trim(f.evidence), fix: f.fix, docsUrl: f.docsUrl })),
  };
}

/** Technical checks of a live URL (no appero.json required). Never writes. */
export async function checkLiveUrl(value, { fetchFn }) {
  const ids = webIds(value);
  if (!ids.ok) return { ok: false, error: ids.error };
  const wk = await fetchWellKnown(ids.origin, { fetchFn });
  const apperoText = wk.state === 'ok' ? wk.text : null;
  const r = await runChecks({ apperoText, readRepoFile: reader(ids.url, fetchFn), url: ids.url, fetchFn, maxRedirects: MAX_REDIRECTS });
  let findings = r.findings;
  let listingChecked = true;
  if (apperoText == null) {
    // No listing file yet: report the technical areas only, and say so.
    listingChecked = false;
    findings = findings.filter((f) => !f.id.startsWith('appero.') && !f.id.startsWith('listing.'));
    findings.push(finding({ id: 'listing.well-known-missing', area: 'listing', level: 'tip', title: 'No /.well-known/appero.json yet', why: 'It carries the store listing (category, texts, privacy policy) and proves you own the site.', evidence: `${ids.origin}${WELL_KNOWN}: ${wk.detail || 'not found'}`, fix: 'Call start_verification and publish the file it returns, completing the listing fields.', docs: '#6-apperojson' }));
  }
  const s = summarize(findings);
  return { ok: true, url: ids.url, listingChecked, ...summarizeResult({ ...s, rulesVersion: r.rulesVersion, findings }) };
}

function reader(appUrl, fetchFn) {
  const origin = new URL(appUrl).origin;
  return async (rel) => {
    let target;
    try { target = new URL(rel, appUrl); } catch { return null; }
    if (target.origin !== origin) return null;
    const r = await fetchChain(target.href, { fetchFn, maxRedirects: MAX_REDIRECTS, readBody: true, maxBytes: 200_000 });
    return r.ok ? r.body : null;
  };
}

const strip = (d) => (d ? { ...d, updatedAt: null, createdAt: null, release: { ...d.release, publishedAt: null }, quality: { ...d.quality, checkedAt: null }, ...(d.pendingRelease ? { pendingRelease: { ...d.pendingRelease, at: null } } : {}) } : null);
const checkIdOf = (tag, trigger) => `${String(tag).replace(/[^A-Za-z0-9._-]/g, '-')}-${trigger}`;

/**
 * Full pipeline for one web app.
 * mode 'submit': the developer asked; mode 'recheck': nightly job (skips unchanged apps).
 * Returns { outcome, ... } with outcome in:
 *   needs_verification | verification_failed | invalid_site | quota | blocked | needs_new_version | unchanged | checked
 */
export async function processWebApp({ store, ids, fetchFn, now = () => new Date(), mode = 'submit' }) {
  const db = store.db;
  const appId = ids.appId;
  const existing = await store.getApp(appId);
  if (existing && (['suspended', 'removed'].includes(existing.status) || existing.source?.type !== 'web')) {
    return { outcome: 'blocked', message: `This app is ${existing.status}. Contact the APPerò team if you think this is a mistake.` };
  }

  const wk = await fetchWellKnown(ids.origin, { fetchFn });
  let parsed = null;
  if (wk.state === 'ok') { try { parsed = JSON.parse(wk.text); } catch { parsed = null; } }
  const obj = parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : null;

  if (mode === 'recheck' && wk.state === 'ok' && obj && existing && existing.status !== 'rejected' && String(obj.version ?? '') === String(existing.release?.tag ?? '')) {
    return { outcome: 'unchanged' };
  }

  // Ownership proof
  const extra = [];
  if (wk.state !== 'ok') {
    if (mode === 'submit' || !existing) {
      return { outcome: 'needs_verification', reason: wk.state === 'missing' ? 'file-missing' : 'file-unreachable', detail: wk.detail };
    }
    extra.push(finding({ id: 'verification.file-unreachable', area: 'listing', level: 'blocking', title: 'The ownership file cannot be loaded', why: 'The store re-checks your app and needs /.well-known/appero.json to stay online.', evidence: `${ids.origin}${WELL_KNOWN}: ${wk.detail}`, fix: 'Put the file back online (same content, same verification token).' }));
  } else {
    const proof = await checkToken(db, { siteKey: ids.siteKey, origin: ids.origin, found: obj?.verification, now: now().getTime() });
    if (!proof.ok) {
      if (mode === 'submit' || !existing) return { outcome: 'verification_failed', reason: proof.reason };
      extra.push(finding({ id: 'verification.lost', area: 'listing', level: 'blocking', title: 'The ownership token is no longer in the well-known file', why: 'Without it the store cannot tell the app still belongs to you.', evidence: `Reason: ${proof.reason}`, fix: 'Restore the "verification" value in /.well-known/appero.json.' }));
    }
  }

  // Free threshold: only for apps the org does not have yet
  if (!existing) {
    const [cfg, org, apps] = await Promise.all([store.getConfig(), store.getOrg(ids.orgId), store.listAppsByOrg(ids.orgId)]);
    const nowMs = now().getTime();
    const bonus = (org?.bonuses ?? []).filter((b) => !b.expiresAt || (b.expiresAt.toMillis ? b.expiresAt.toMillis() : new Date(b.expiresAt).getTime()) > nowMs).reduce((s, b) => s + (Number(b.value) || 0), 0);
    const allowed = (Number(cfg.freeAppsDefault) || 1) + bonus;
    const used = apps.filter((a) => ACTIVE.includes(a.status)).length;
    if (used >= allowed) return { outcome: 'quota', used, allowed };
  }

  // Checks. The well-known file doubles as appero.json.
  const startedAt = now();
  const appUrl = typeof obj?.url === 'string' ? obj.url : ids.url;
  const result = await runChecks({ apperoText: wk.state === 'ok' ? wk.text : null, readRepoFile: reader(ids.url, fetchFn), url: ids.url, fetchFn, maxRedirects: MAX_REDIRECTS });
  const findings = [...extra, ...result.findings];
  if (obj && typeof obj.url === 'string') {
    const dec = parseAppUrl(obj.url);
    if (!dec.ok || dec.origin !== ids.origin || !sameAppUrl(dec.url, ids.url)) {
      findings.push(finding({ id: 'appero.url-mismatch', area: 'listing', level: 'blocking', title: '"url" in the well-known file is not the app you submitted', why: 'The proof of ownership is bound to one origin and one app.', evidence: `file: ${obj.url}, submitted: ${ids.url}`, fix: `Set "url" to ${ids.url} (same origin as the file).`, docs: '#6-apperojson' }));
    }
  }
  if (obj && !obj.version) {
    findings.push(finding({ id: 'listing.version-missing', area: 'listing', level: 'improve', title: 'No "version" in the well-known file', why: 'Without it the store cannot tell when you ship an update, so changes are not picked up automatically.', evidence: 'The "version" field is missing.', fix: 'Add "version": "1.0.0" and change it at every release.', docs: '#6-apperojson' }));
  }
  const summary = summarize(findings);
  const finishedAt = now();
  const pass = summary.result === 'pass';
  const tag = String(obj?.version || existing?.release?.tag || '0');

  if (existing?.review?.decision === 'rejected' && existing.status === 'rejected' && existing.release?.tag === tag) {
    return { outcome: 'needs_new_version', message: 'A reviewer rejected this version. Fix what the review asks for and change "version" in the well-known file, then submit again.' };
  }

  const trigger = mode === 'submit' ? 'manual' : existing?.release?.tag !== tag ? 'release' : 'discovery';
  const checkId = checkIdOf(tag, trigger);
  const manifest = result.extracted.manifest;
  const listing = buildListing({ appero: result.extracted.appero, extracted: result.extracted, manifest });
  const slug = existing?.slug ?? (await chooseWebSlug({ name: listing.name || ids.host, appId, taken: (s) => store.getAppIdBySlug(s) }));
  const at = now();
  const next = {
    orgId: ids.orgId, slug,
    source: { type: 'web', origin: ids.origin, startUrl: ids.url, manifestUrl: result.extracted.manifestUrl || '' },
    url: typeof result.extracted.appero?.url === 'string' ? result.extracted.appero.url : ids.url,
    listing,
    release: existing && existing.release?.tag === tag ? existing.release : { tag, name: tag, publishedAt: at, notes: {}, url: '' },
    quality: { score: summary.score, blocking: summary.blocking, rulesVersion: result.rulesVersion, checkedAt: finishedAt, checkId },
  };
  next.status = decideStatus({ existing, next, pass });

  let doc;
  if (existing?.status === 'published' && !pass) {
    doc = { ...existing, pendingRelease: { tag, checkId, result: 'fail', at }, updatedAt: at };
  } else {
    doc = { ...(existing ?? {}), ...next, createdAt: existing?.createdAt ?? at, updatedAt: at };
    delete doc.pendingRelease;
  }

  const full = { ...result, ...summary, findings };
  let changed = false;
  if (!same(strip(existing), strip(doc))) {
    changed = true;
    const org = await store.getOrg(ids.orgId);
    if (!org) await store.setOrg(ids.orgId, { type: 'web', name: ids.host, origin: ids.origin, plan: 'free', bonuses: [], createdAt: at });
    await store.setApp(appId, doc);
    await store.setCheck(appId, checkId, {
      trigger, releaseTag: tag, startedAt, finishedAt, rulesVersion: result.rulesVersion,
      result: summary.result, score: summary.score, areas: summary.areas, findings,
    });
    if (isPublicChange(existing, doc)) await store.bumpContentVersion();
  }
  return { outcome: 'checked', created: !existing, changed, appId, slug, status: doc.status, pendingRelease: doc.pendingRelease ?? null, appUrl, check: summarizeResult(full) };
}

/** Status of an app, safe to show to anyone who knows its URL (no private review fields). */
export async function getAppStatus(store, appId) {
  const app = await store.getApp(appId);
  if (!app) return null;
  const last = await store.lastCheck(appId);
  const cfg = await store.getConfig();
  const rounds = roundsSummary(app, cfg);
  let latestReview = null;
  if (rounds.latest?.roundId && rounds.latest.status === 'done') {
    const rs = await store.db.doc(`apps/${appId}/reviews/${rounds.latest.roundId}`).get();
    const r = rs.exists ? rs.data() : null;
    if (r) latestReview = { roundId: rounds.latest.roundId, number: r.number, overall: r.overall ?? null, counts: r.counts ?? null, summary: r.summary ?? null, areaScores: r.areaScores ?? null };
  }
  return {
    appId, status: app.status, slug: app.slug,
    name: app.listing?.name ?? null,
    score: app.quality?.score ?? null, blocking: app.quality?.blocking ?? null,
    version: app.release?.tag ?? null,
    reviewDecision: app.review?.decision ?? null,
    pendingRelease: app.pendingRelease ? { tag: app.pendingRelease.tag, result: app.pendingRelease.result } : null,
    reviewRounds: { used: rounds.used, freeLimit: rounds.freeLimit, freeLeft: rounds.freeLeft, awaitingApproval: rounds.awaitingApproval, latestStatus: rounds.latest?.status ?? null },
    latestReview,
    reportUrl: { it: `${SITE}it/report/${appId}/`, en: `${SITE}en/report/${appId}/` },
    publicNote: Object.fromEntries(PUBLIC_NOTE_FIELDS.filter((l) => app.review?.publicNote?.[l]).map((l) => [l, app.review.publicNote[l]])),
    lastCheck: last ? summarizeResult({ result: last.result, score: last.score, blocking: (last.findings || []).filter((f) => f.level === 'blocking').length, rulesVersion: last.rulesVersion, areas: last.areas || {}, findings: last.findings || [] }, { maxFindings: 15 }) : null,
  };
}

export { startVerification };

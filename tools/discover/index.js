#!/usr/bin/env node
// Nightly auto-discovery. Modes:
//   --dry-run                      in-memory, prints JSON, never touches Firestore
//   FIRESTORE_EMULATOR_HOST=...    writes to the local emulator
//   GOOGLE_APPLICATION_CREDENTIALS real Firestore (GitHub Actions only)
// Options: --repo owner/name (repeatable, skips search and removal sweep), --project <id>
import { parseArgs } from 'node:util';
import { appendFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { runChecks } from '../lib/checks.js';
import { splitReleaseNotes } from '../lib/notes.js';
import { appIdOf, orgIdOf, chooseSlug, buildListing, decideStatus, isPublicChange, same } from '../lib/appdoc.js';
import { createGithub, TOPIC } from './github.js';
import { createMemoryStore, createFirestoreStore } from './store.js';

const noop = () => {};

/**
 * Run one discovery pass.
 * @returns {{run, skipped, publicChange}}
 */
export async function discover({ github, store, fetchFn = fetch, clock, now = () => new Date(), log = noop, only = null, checks = runChecks }) {
  const startedAt = now();
  const run = { startedAt, finishedAt: null, found: 0, created: 0, updated: 0, errors: [] };
  const skipped = [];
  let publicChange = false;

  let items;
  if (only?.length) {
    items = [];
    for (const full of only) {
      const [o, n] = full.split('/');
      const repo = await github.getRepo(o, n);
      if (!repo) run.errors.push({ repo: full, message: 'repository not found' });
      else items.push(repo);
    }
  } else {
    items = await github.searchRepos();
  }
  run.found = items.length;
  log(`found ${items.length} repositories`);

  const allApps = await store.listApps();
  const seen = new Set();
  const userCache = new Map();

  for (const item of items) {
    const full = item.full_name;
    seen.add(appIdOf(item.owner.login, item.name));
    try {
      const outcome = await processRepo(item);
      if (outcome.skipped) { skipped.push({ repo: full, reason: outcome.skipped }); log(`skip ${full}: ${outcome.skipped}`); }
      else { run[outcome.created ? 'created' : 'updated'] += 1; log(`${outcome.created ? 'created' : 'updated'} ${full} -> ${outcome.status}`); }
      if (outcome.publicChange) publicChange = true;
    } catch (e) {
      run.errors.push({ repo: full, message: String(e?.message || e) });
      log(`error ${full}: ${e?.message || e}`);
    }
  }

  // Apps whose repo lost the topic (or was archived/deleted) leave the store.
  if (!only?.length) {
    for (const app of allApps) {
      if (seen.has(app.id) || ['removed', 'suspended'].includes(app.status)) continue;
      try {
        const repo = await github.getRepo(app.repo.owner, app.repo.name);
        const stillListed = repo && !repo.archived && !repo.private && (repo.topics ?? []).includes(TOPIC);
        if (stillListed) continue; // the search simply missed it: leave untouched
        const next = { ...app, status: 'removed', updatedAt: now() };
        delete next.id;
        await store.setApp(app.id, next);
        run.updated += 1;
        if (app.status === 'published') publicChange = true;
        log(`removed ${app.id}`);
      } catch (e) {
        run.errors.push({ repo: app.id, message: String(e?.message || e) });
      }
    }
  }

  if (publicChange) await store.bumpContentVersion();
  run.finishedAt = now();
  const runId = startedAt.toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
  await store.addRun(runId, run);
  return { runId, run, skipped, publicChange };

  async function processRepo(item) {
    const owner = item.owner.login;
    const name = item.name;
    const appId = appIdOf(owner, name);
    const orgId = orgIdOf(owner);
    const existing = await store.getApp(appId);
    if (existing && ['suspended', 'removed'].includes(existing.status)) return { skipped: `status ${existing.status}` };

    const release = await github.latestRelease(owner, name);
    if (!release) return { skipped: 'no release yet' };
    const tag = release.tag_name;
    const autoRejected = existing?.status === 'rejected' && !existing.review?.decision;
    const pendingSameTag = existing?.pendingRelease?.tag === tag; // failed release of a published app: retry nightly
    if (existing && existing.release?.tag === tag && !autoRejected && !pendingSameTag) return { skipped: 'unchanged' };

    const defaultBranch = item.default_branch || 'main';
    const readRepoFile = async (p) => (await github.readFile(owner, name, tag, p)) ?? (await github.readFile(owner, name, defaultBranch, p));
    const apperoText = await readRepoFile('appero.json');
    if (apperoText == null && !existing) return { skipped: 'no appero.json' };

    const startedAtCheck = now();
    const result = await checks({ apperoText, readRepoFile, fetchFn, ...(clock ? { clock } : {}) });
    const finishedAtCheck = now();
    const pass = result.result === 'pass';
    const trigger = existing && existing.release?.tag !== tag ? 'release' : 'discovery';
    const checkId = `${tag.replace(/[^A-Za-z0-9._-]/g, '-')}-${trigger}`;

    const slug = existing?.slug ?? (await chooseSlug({ owner, repo: name, appId, slugTaken: (s) => store.getAppIdBySlug(s) }));
    const listing = buildListing({ appero: result.extracted.appero, extracted: result.extracted, manifest: result.extracted.manifest });
    const next = {
      orgId, slug,
      source: { type: 'github', owner, repo: name },
      repo: { owner, name, id: item.id, url: item.html_url, defaultBranch },
      url: typeof result.extracted.appero?.url === 'string' ? result.extracted.appero.url : '',
      listing,
      release: { tag, name: release.name || tag, publishedAt: new Date(release.published_at || release.created_at), notes: splitReleaseNotes(release.body), url: release.html_url },
      quality: { score: result.score, blocking: result.blocking, rulesVersion: result.rulesVersion, checkedAt: finishedAtCheck, checkId },
    };
    next.status = decideStatus({ existing, next, pass });

    const at = now();
    let doc;
    if (existing?.status === 'published' && !pass) {
      // Bad release on a published app: keep the approved listing/release, record the failed check.
      doc = { ...existing, pendingRelease: { tag, checkId, result: 'fail', at }, updatedAt: at };
    } else {
      doc = { ...(existing ?? {}), ...next, createdAt: existing?.createdAt ?? at, updatedAt: at };
      delete doc.pendingRelease; // a passing release clears it
    }
    if (!same(stable(existing), stable(doc))) {
      // organization profile
      const org = await store.getOrg(orgId);
      const profile = await orgProfile(item.owner);
      let orgChanged = false;
      if (!org) { await store.setOrg(orgId, { ...profile, plan: 'free', bonuses: [], createdAt: at }); }
      else if (!same(pick(org, profile), profile)) { await store.setOrg(orgId, profile); orgChanged = true; }
      await store.setApp(appId, doc);
      await store.setCheck(appId, checkId, {
        trigger, releaseTag: tag, startedAt: startedAtCheck, finishedAt: finishedAtCheck, rulesVersion: result.rulesVersion,
        result: result.result, score: result.score, areas: result.areas, findings: result.findings,
      });
      const orgHasPublished = allApps.some((a) => a.orgId === orgId && a.status === 'published');
      return { created: !existing, status: next.status, publicChange: isPublicChange(existing, doc) || (orgChanged && orgHasPublished) };
    }
    return { skipped: 'no change after recheck' };
  }

  async function orgProfile(owner) {
    if (!userCache.has(owner.login)) {
      const u = await github.getUser(owner.login).catch(() => null);
      userCache.set(owner.login, u);
    }
    const u = userCache.get(owner.login);
    return {
      githubLogin: owner.login,
      githubId: owner.id,
      type: owner.type === 'Organization' ? 'organization' : 'user',
      name: u?.name || owner.login,
      avatarUrl: owner.avatar_url,
    };
  }
}

const pick = (obj, like) => Object.fromEntries(Object.keys(like).map((k) => [k, obj[k]]));
const stable = (d) => (d ? { ...d, updatedAt: null, createdAt: null, quality: { ...d.quality, checkedAt: null }, ...(d.pendingRelease ? { pendingRelease: { ...d.pendingRelease, at: null } } : {}) } : null);

// ---- CLI -------------------------------------------------------------------
async function main() {
  const { values } = parseArgs({
    options: { 'dry-run': { type: 'boolean', default: false }, repo: { type: 'string', multiple: true }, project: { type: 'string', default: process.env.FIREBASE_PROJECT_ID || '' } },
  });
  const log = (m) => console.error(`[discover] ${m}`);
  const github = createGithub();
  if (!github.authenticated) log('no GITHUB_TOKEN: unauthenticated GitHub API (low rate limits)');

  let store;
  if (values['dry-run']) store = createMemoryStore();
  else if (process.env.FIRESTORE_EMULATOR_HOST || process.env.GOOGLE_APPLICATION_CREDENTIALS) store = await createFirestoreStore({ projectId: values.project });
  else { console.error('No Firestore target: set FIRESTORE_EMULATOR_HOST or GOOGLE_APPLICATION_CREDENTIALS, or use --dry-run.'); process.exit(2); }
  log(`mode: ${values['dry-run'] ? 'dry-run' : store.kind}`);

  const { run, skipped, publicChange, runId } = await discover({ github, store, log, only: values.repo });

  if (values['dry-run']) console.log(JSON.stringify({ run, skipped, publicChange, would: store.ops }, null, 2));
  else console.log(JSON.stringify({ runId, run, skipped, publicChange }, null, 2));

  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `content_changed=${publicChange && !values['dry-run']}\n`);
  if (process.env.GITHUB_STEP_SUMMARY) {
    appendFileSync(process.env.GITHUB_STEP_SUMMARY, `## Discovery ${values['dry-run'] ? '(dry run)' : ''}\n\n| found | created | updated | skipped | errors | public change |\n|---|---|---|---|---|---|\n| ${run.found} | ${run.created} | ${run.updated} | ${skipped.length} | ${run.errors.length} | ${publicChange} |\n`);
  }
  process.exit(run.errors.length ? 1 : 0);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((e) => { console.error(e); process.exit(1); });
}

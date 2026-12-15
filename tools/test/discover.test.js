import { test } from 'node:test';
import assert from 'node:assert/strict';
import { discover } from '../discover/index.js';
import { createMemoryStore } from '../discover/store.js';
import { dirFetch, readStarterFile, starterAppero, fakeClock, STARTER_URL } from './helpers.js';

const REPO = { id: 42, name: 'APPero-starter', full_name: 'PZero/APPero-starter', html_url: 'https://github.com/PZero/APPero-starter', default_branch: 'main', owner: { login: 'PZero', id: 7, type: 'User', avatar_url: 'https://avatars.example/7' } };
const release = (tag, body = '## IT\nPrima versione\n\n## EN\nFirst release') => ({ tag_name: tag, name: tag, body, published_at: '2026-12-15T10:00:00Z', html_url: `https://github.com/PZero/APPero-starter/releases/tag/${tag}` });

function fakeGithub({ repos = [REPO], rel = release('v1.0.0'), files = {}, topics = ['appero-pwa'] } = {}) {
  const state = { repos, rel, files, topics };
  return {
    state,
    authenticated: true,
    searchRepos: async () => state.repos,
    getRepo: async (o, n) => (state.repos.find((r) => r.full_name.toLowerCase() === `${o}/${n}`.toLowerCase()) ? { ...REPO, topics: state.topics, archived: false, private: false } : null),
    getUser: async () => ({ name: 'P Zero' }),
    latestRelease: async () => state.rel,
    readFile: async (o, n, ref, p) => (p in state.files ? state.files[p] : readStarterFile(p)),
  };
}
const go = (github, store, fetchFn = dirFetch()) => discover({ github, store, fetchFn, clock: fakeClock(), now: () => new Date('2026-12-16T02:00:00Z'), log: () => {} });

test('first run creates org, app (in_review), check and run; second run is idempotent', async () => {
  const store = createMemoryStore();
  const gh = fakeGithub();
  const r1 = await go(gh, store);
  assert.equal(r1.run.found, 1);
  assert.equal(r1.run.created, 1);
  assert.deepEqual(r1.run.errors, []);
  const app = store.ops.apps['pzero--appero-starter'];
  assert.equal(app.status, 'in_review');
  assert.equal(app.slug, 'appero-starter');
  assert.equal(app.orgId, 'pzero');
  assert.equal(app.listing.name, 'Respiro');
  assert.equal(app.listing.iconMaskable, true);
  assert.equal(app.listing.category, 'health-fitness');
  assert.equal(app.listing.screenshots.length, 3);
  assert.deepEqual(app.release.notes, { it: 'Prima versione', en: 'First release' });
  assert.equal(app.quality.blocking, 0);
  assert.equal(store.ops.orgs.pzero.plan, 'free');
  assert.equal(store.ops.orgs.pzero.name, 'P Zero');
  const check = Object.values(store.ops.checks)[0];
  assert.equal(check.result, 'pass');
  assert.equal(check.trigger, 'discovery');
  assert.equal(store.ops.runs.length, 1);
  assert.equal(r1.publicChange, false);
  assert.equal(store.ops.contentVersionBumps, 0);

  const writes = JSON.stringify(store.ops.apps);
  const r2 = await go(gh, store);
  assert.equal(r2.run.created + r2.run.updated, 0);
  assert.equal(r2.skipped[0].reason, 'unchanged');
  assert.equal(JSON.stringify(store.ops.apps), writes);
});

test('skips repos without release or appero.json', async () => {
  const noRel = await go(fakeGithub({ rel: null }), createMemoryStore());
  assert.equal(noRel.skipped[0].reason, 'no release yet');
  const noJson = await go(fakeGithub({ files: { 'appero.json': null } }), createMemoryStore());
  assert.equal(noJson.skipped[0].reason, 'no appero.json');
});

test('broken link is rejected automatically with a report, and re-checked after a fix', async () => {
  const store = createMemoryStore();
  const gh = fakeGithub();
  const down = dirFetch({ overrides: { [STARTER_URL]: () => { throw new TypeError('fetch failed'); } } });
  await go(gh, store, down);
  assert.equal(store.ops.apps['pzero--appero-starter'].status, 'rejected');
  assert.ok(Object.values(store.ops.checks)[0].findings.some((f) => f.id === 'reach.unreachable'));
  const r = await go(gh, store); // same release, site fixed
  assert.equal(r.run.updated, 1);
  assert.equal(store.ops.apps['pzero--appero-starter'].status, 'in_review');
});

test('published app: new release with only notes stays published; changed name goes back to review; reviewer data is preserved', async () => {
  const store = createMemoryStore();
  const gh = fakeGithub();
  await go(gh, store);
  const id = 'pzero--appero-starter';
  const app = await store.getApp(id);
  await store.setApp(id, { ...app, status: 'published', publishedAt: new Date('2026-12-16T03:00:00Z'), review: { decision: 'approved', notes: 'ok', by: 'u1', at: new Date(), publicNote: { it: 'Bella', en: 'Nice' } }, contentVersion: 3 });

  gh.state.rel = release('v1.0.1', 'only notes');
  const r = await go(gh, store);
  const after = await store.getApp(id);
  assert.equal(after.status, 'published');
  assert.equal(after.release.tag, 'v1.0.1');
  assert.deepEqual(after.release.notes, { it: 'only notes', en: 'only notes' });
  assert.equal(after.review.publicNote.en, 'Nice');
  assert.equal(after.contentVersion, 3);
  assert.ok(after.publishedAt);
  assert.equal(r.publicChange, true);
  assert.equal(store.ops.contentVersionBumps, 1);
  assert.ok(Object.keys(store.ops.checks).some((k) => k.endsWith('v1.0.1-release')));

  const manifest = JSON.parse(await readStarterFile('manifest.webmanifest'));
  manifest.name = 'Respiro Plus';
  gh.state.rel = release('v1.1.0');
  const rename = dirFetch({ overrides: { [`${STARTER_URL}manifest.webmanifest`]: new Response(JSON.stringify(manifest), { headers: { 'content-type': 'application/manifest+json' } }) } });
  await go(gh, store, rename);
  assert.equal((await store.getApp(id)).status, 'in_review');
});

test('suspended apps are never touched; slug conflicts get the owner suffix', async () => {
  const store = createMemoryStore({ apps: { 'pzero--appero-starter': { status: 'suspended', slug: 'appero-starter', repo: { owner: 'PZero', name: 'APPero-starter' } } } });
  const r = await go(fakeGithub(), store);
  assert.equal(r.skipped[0].reason, 'status suspended');
  assert.equal(Object.keys(store.ops.apps).length, 0);

  const other = createMemoryStore({ apps: { 'someone--appero-starter': { status: 'published', slug: 'appero-starter', repo: { owner: 'someone', name: 'APPero-starter' } } } });
  const gh = fakeGithub();
  await go(gh, other);
  assert.equal(other.ops.apps['pzero--appero-starter'].slug, 'appero-starter-pzero');
});

test('app whose repo lost the topic is removed; one the search merely missed is kept', async () => {
  const seed = { 'pzero--appero-starter': { status: 'published', slug: 'appero-starter', orgId: 'pzero', repo: { owner: 'PZero', name: 'APPero-starter' } } };
  const gone = createMemoryStore({ apps: structuredClone(seed) });
  const gh = fakeGithub({ topics: [] });
  gh.state.repos = [];
  gh.getRepo = async () => ({ topics: [], archived: false, private: false });
  const r = await go(gh, gone);
  assert.equal(gone.ops.apps['pzero--appero-starter'].status, 'removed');
  assert.equal(r.publicChange, true);
  assert.equal(gone.ops.contentVersionBumps, 1);

  const kept = createMemoryStore({ apps: structuredClone(seed) });
  const gh2 = fakeGithub();
  gh2.state.repos = [];
  gh2.getRepo = async () => ({ topics: ['appero-pwa'], archived: false, private: false });
  await go(gh2, kept);
  assert.equal(Object.keys(kept.ops.apps).length, 0);
});

test('an error in one repo is recorded and does not stop the run', async () => {
  const store = createMemoryStore();
  const gh = fakeGithub({ repos: [{ ...REPO, name: 'boom', full_name: 'PZero/boom' }, REPO] });
  const orig = gh.latestRelease;
  gh.latestRelease = async (o, n) => { if (n === 'boom') throw new Error('rate limit'); return orig(); };
  const r = await go(gh, store);
  assert.equal(r.run.errors.length, 1);
  assert.equal(r.run.created, 1);
});

test('published app: a release that fails the checks keeps the approved version and sets pendingRelease; a later pass clears it', async () => {
  const store = createMemoryStore();
  const gh = fakeGithub();
  await go(gh, store);
  const id = 'pzero--appero-starter';
  const app = await store.getApp(id);
  await store.setApp(id, { ...app, status: 'published' });

  gh.state.rel = release('v2.0.0');
  const down = dirFetch({ overrides: { [STARTER_URL]: () => { throw new TypeError('fetch failed'); } } });
  await go(gh, store, down);
  let after = await store.getApp(id);
  assert.equal(after.status, 'published');
  assert.equal(after.release.tag, 'v1.0.0');
  assert.equal(after.quality.blocking, 0);
  assert.equal(after.pendingRelease.tag, 'v2.0.0');
  assert.equal(after.pendingRelease.result, 'fail');
  assert.ok(store.ops.checks[`${id}/${after.pendingRelease.checkId}`].findings.length > 0);

  const writes = JSON.stringify(store.ops.apps);
  await go(gh, store, down); // nightly retry, nothing new: no rewrite
  assert.equal(JSON.stringify(store.ops.apps), writes);

  await go(gh, store); // site fixed
  after = await store.getApp(id);
  assert.equal(after.status, 'published');
  assert.equal(after.release.tag, 'v2.0.0');
  assert.equal('pendingRelease' in after, false);
});

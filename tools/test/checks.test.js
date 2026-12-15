import { test } from 'node:test';
import assert from 'node:assert/strict';
import { runChecks } from '../lib/checks.js';
import { renderReport } from '../lib/report.js';
import { dirFetch, readStarterFile, starterAppero, ids, fakeClock, STARTER_URL } from './helpers.js';

const run = (extra = {}) => runChecks({ apperoText: starterAppero(), readRepoFile: readStarterFile, fetchFn: dirFetch(), clock: fakeClock(), ...extra });

test('the starter passes its own checks with no blocking issue and a high score', async () => {
  const r = await run();
  assert.deepEqual(ids(r, 'blocking'), []);
  assert.equal(r.result, 'pass');
  assert.ok(r.score >= 90, `score ${r.score}: ${ids(r)}`);
  assert.equal(r.extracted.manifest.name, 'Respiro');
  assert.equal(r.extracted.screenshots.length, 3);
  assert.match(r.extracted.iconUrl, /icon-maskable-512\.png$/); assert.equal(r.extracted.iconMaskable, true);
  assert.match(renderReport(r), /PASS/);
});

test('findings have the contract shape', async () => {
  const r = await run({ fetchFn: dirFetch({ overrides: { [STARTER_URL]: '<html><body>hi</body></html>' } }) });
  assert.ok(r.findings.length > 0);
  for (const f of r.findings) {
    for (const k of ['id', 'area', 'level', 'title', 'why', 'evidence', 'fix', 'docsUrl']) assert.ok(k in f, `${f.id} lacks ${k}`);
    assert.ok(['blocking', 'improve', 'tip'].includes(f.level));
  }
});

test('page without manifest link and service worker is rejected', async () => {
  const r = await run({ fetchFn: dirFetch({ overrides: { [STARTER_URL]: '<!doctype html><title>x</title><p>hi</p>' } }) });
  assert.equal(r.result, 'fail');
  assert.ok(ids(r, 'blocking').includes('manifest.link-missing'));
  assert.ok(ids(r, 'blocking').includes('sw.not-registered'));
});

test('unreachable app is a blocking reachability issue', async () => {
  const r = await run({ fetchFn: dirFetch({ overrides: { [STARTER_URL]: () => { throw new TypeError('fetch failed'); } } }) });
  assert.deepEqual(ids(r, 'blocking').filter((i) => i.startsWith('reach.')), ['reach.unreachable']);
  assert.equal(r.areas.reachability.score, 50);
});

test('HTTP 404 and non-https url are blocking', async () => {
  const r404 = await run({ fetchFn: dirFetch({ overrides: { [STARTER_URL]: null } }) });
  assert.ok(ids(r404, 'blocking').includes('reach.status'));
  const http = await run({ url: 'http://example.com/' });
  assert.ok(ids(http, 'blocking').includes('reach.not-https'));
  const local = await run({ url: 'https://192.168.0.5/' });
  assert.ok(ids(local, 'blocking').includes('reach.unsafe-host'));
});

test('redirects: counted, and downgrade to http is blocking', async () => {
  const hop = (to) => new Response(null, { status: 301, headers: { location: to } });
  const chain = await run({ fetchFn: dirFetch({ overrides: {
    'https://a.example/': hop('https://b.example/'), 'https://b.example/': hop('https://c.example/'), 'https://c.example/': hop(STARTER_URL),
  } }), url: 'https://a.example/' });
  assert.ok(ids(chain, 'improve').includes('reach.redirects'));
  const down = await run({ fetchFn: dirFetch({ overrides: { 'https://a.example/': hop('http://a.example/x'), 'http://a.example/x': new Response('<html>', { status: 200 }) } }), url: 'https://a.example/' });
  assert.ok(ids(down).includes('reach.unreachable') || ids(down).includes('reach.redirect-http'));
});

test('slow response gives an improve finding', async () => {
  const r = await run({ clock: fakeClock(4000) });
  assert.ok(ids(r, 'improve').includes('reach.slow'));
});

test('manifest problems', async () => {
  const bad = JSON.stringify({ name: 'X', icons: [{ src: 'icons/icon-192.png', sizes: '192x192' }], display: 'browser' });
  const r = await run({ fetchFn: dirFetch({ overrides: { [`${STARTER_URL}manifest.webmanifest`]: new Response(bad, { status: 200, headers: { 'content-type': 'application/manifest+json' } }) } }) });
  const blocking = ids(r, 'blocking');
  for (const id of ['manifest.start-url', 'manifest.display', 'manifest.icon-512', 'manifest.icon-maskable', 'manifest.screenshots-narrow']) assert.ok(blocking.includes(id), id);
  const broken = await run({ fetchFn: dirFetch({ overrides: { [`${STARTER_URL}manifest.webmanifest`]: '{oops' } }) });
  assert.ok(ids(broken, 'blocking').includes('manifest.invalid-json'));
});

test('declared icon that does not load is blocking', async () => {
  const r = await run({ fetchFn: dirFetch({ overrides: { [`${STARTER_URL}icons/icon-512.png`]: null } }) });
  assert.ok(ids(r, 'blocking').includes('manifest.icon-unreachable'));
});

test('service worker without fetch handler or at wrong scope', async () => {
  const js = { 'content-type': 'text/javascript' };
  const noFetch = await run({ fetchFn: dirFetch({ overrides: { [`${STARTER_URL}sw.js`]: new Response('self.addEventListener("install",()=>{})', { headers: js }) } }) });
  assert.ok(ids(noFetch, 'blocking').includes('sw.no-fetch'));
  const missing = await run({ fetchFn: dirFetch({ overrides: { [`${STARTER_URL}sw.js`]: null } }) });
  assert.ok(ids(missing, 'blocking').includes('sw.unreachable'));
  const wrongMime = await run({ fetchFn: dirFetch({ overrides: { [`${STARTER_URL}sw.js`]: new Response('addEventListener("fetch",()=>caches.match(1))', { headers: { 'content-type': 'text/html' } }) } }) });
  assert.ok(ids(wrongMime, 'improve').includes('sw.mime'));
});

test('appero.json problems: missing, invalid, bad category, missing descriptions', async () => {
  assert.ok(ids(await run({ apperoText: null }), 'blocking').includes('appero.missing'));
  assert.ok(ids(await run({ apperoText: '{nope' }), 'blocking').includes('appero.json-syntax'));
  const bad = JSON.parse(starterAppero());
  bad.category = 'not-a-category';
  bad.subtitle.en = 'x'.repeat(31);
  const r = await run({ apperoText: JSON.stringify(bad) });
  assert.ok(ids(r, 'blocking').filter((i) => i === 'appero.invalid').length >= 2);
  assert.equal(r.result, 'fail');
  const noDesc = await run({ readRepoFile: async (p) => (p.startsWith('store/') ? null : readStarterFile(p)) });
  assert.ok(ids(noDesc, 'blocking').includes('listing.description-it-missing'));
  const short = await run({ readRepoFile: async (p) => (p.startsWith('store/') ? 'too short' : readStarterFile(p)) });
  assert.ok(ids(short, 'improve').includes('listing.description-en-length'));
});

test('broken privacy policy link is blocking, broken support link is not', async () => {
  const r = await run({ fetchFn: dirFetch({ overrides: { [`${STARTER_URL}privacy.html`]: null } }) });
  assert.ok(ids(r, 'blocking').includes('listing.privacy-unreachable'));
  assert.ok(ids(r, 'improve').includes('listing.support-unreachable'));
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { splitReleaseNotes } from '../lib/notes.js';
import { decideStatus, appIdOf, chooseSlug, categoryOf, isPublicChange } from '../lib/appdoc.js';
import { unsafeUrlReason, fetchChain } from '../lib/http.js';
import { summarize, finding } from '../lib/findings.js';
import { parseHtml } from '../lib/html.js';

test('release notes split by language headings', () => {
  assert.deepEqual(splitReleaseNotes('## IT\nCiao\n\n## EN\nHello\nworld'), { it: 'Ciao', en: 'Hello\nworld' });
  assert.deepEqual(splitReleaseNotes('## EN\nOnly english'), { en: 'Only english' });
  assert.deepEqual(splitReleaseNotes('Plain notes'), { it: 'Plain notes', en: 'Plain notes' });
  assert.deepEqual(splitReleaseNotes(''), {});
  assert.deepEqual(splitReleaseNotes(null), {});
  assert.deepEqual(splitReleaseNotes('## it\r\nA\r\n## en\r\nB'), { it: 'A', en: 'B' });
});

test('ids and slugs', async () => {
  assert.equal(appIdOf('PZero', 'Meteo'), 'pzero--meteo');
  assert.equal(await chooseSlug({ owner: 'A', repo: 'Meteo', appId: 'a--meteo', slugTaken: async () => null }), 'meteo');
  assert.equal(await chooseSlug({ owner: 'A', repo: 'Meteo', appId: 'a--meteo', slugTaken: async () => 'b--meteo' }), 'meteo-a');
  assert.equal(await chooseSlug({ owner: 'A', repo: 'Meteo', appId: 'a--meteo', slugTaken: async () => 'a--meteo' }), 'meteo');
  assert.equal(categoryOf({ category: 'games', gameGenre: 'puzzle' }), 'games-puzzle');
  assert.equal(categoryOf({ category: 'weather' }), 'weather');
});

test('state machine', () => {
  const app = (status, over = {}) => ({ status, url: 'https://x.example/', listing: { name: 'A', iconUrl: 'i', subtitle: { it: 's', en: 's' }, description: { it: 'd', en: 'd' } }, ...over });
  const same = app('published');
  assert.equal(decideStatus({ existing: null, next: same, pass: true }), 'in_review');
  assert.equal(decideStatus({ existing: null, next: same, pass: false }), 'rejected');
  assert.equal(decideStatus({ existing: app('published'), next: same, pass: true }), 'published');
  assert.equal(decideStatus({ existing: app('published'), next: app('x', { listing: { ...same.listing, name: 'B' } }), pass: true }), 'in_review');
  assert.equal(decideStatus({ existing: app('published'), next: app('x', { url: 'https://y.example/' }), pass: true }), 'in_review');
  assert.equal(decideStatus({ existing: app('published'), next: same, pass: false }), 'published');
  assert.equal(decideStatus({ existing: app('rejected'), next: same, pass: true }), 'in_review');
  assert.equal(decideStatus({ existing: app('in_review'), next: same, pass: true }), 'in_review');
  assert.equal(decideStatus({ existing: app('suspended'), next: same, pass: true }), null);
  assert.equal(decideStatus({ existing: app('removed'), next: same, pass: false }), null);
  assert.equal(isPublicChange(app('in_review'), app('in_review')), false);
  assert.equal(isPublicChange(app('published'), app('in_review')), true);
});

test('unsafe URLs', () => {
  assert.equal(unsafeUrlReason('https://pzero.github.io/x'), null);
  for (const u of ['http://a.example/', 'https://localhost/', 'https://127.0.0.1/', 'https://10.1.2.3/', 'https://8.8.8.8/', 'https://intranet/', 'https://[::1]/', 'nope']) assert.ok(unsafeUrlReason(u), u);
});

test('fetchChain follows redirects and reports errors without throwing', async () => {
  const fetchFn = async (u) => (u === 'https://a.example/'
    ? new Response(null, { status: 302, headers: { location: '/b' } })
    : new Response('ok', { status: 200, headers: { 'content-type': 'text/html' } }));
  const r = await fetchChain('https://a.example/', { fetchFn });
  assert.equal(r.finalUrl, 'https://a.example/b');
  assert.equal(r.redirects.length, 1);
  assert.equal(r.body, 'ok');
  const loop = await fetchChain('https://a.example/', { fetchFn: async () => new Response(null, { status: 302, headers: { location: '/' } }), maxRedirects: 3 });
  assert.match(loop.error, /redirects/);
  const down = await fetchChain('https://a.example/', { fetchFn: async () => { throw new TypeError('fetch failed'); } });
  assert.equal(down.ok, false);
});

test('scoring', () => {
  const f = (level, area = 'listing') => finding({ id: 'x', area, level, title: 't', why: 'w' });
  assert.equal(summarize([]).score, 100);
  assert.equal(summarize([]).result, 'pass');
  assert.equal(summarize([f('blocking')]).result, 'fail');
  assert.equal(summarize([f('tip'), f('tip')]).areas.listing.score, 94);
  assert.equal(summarize([f('improve'), f('improve'), f('improve'), f('improve')]).result, 'fail'); // area below 60
});

test('html scanner', () => {
  const d = parseHtml('<!-- <link rel="manifest" href="no"> --><html lang="it"><head><title> T </title><link rel=manifest href=m.json><link rel="apple-touch-icon" href="a.png"><meta name="viewport" content="x"></head><script src="a.js"></script><script>1</script>');
  assert.equal(d.manifestHref, 'm.json');
  assert.equal(d.lang, 'it');
  assert.equal(d.title, 'T');
  assert.ok(d.hasAppleTouchIcon && d.hasViewport);
  assert.equal(d.scripts.length, 2);
});

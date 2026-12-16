// In-process HTTP test of the MCP server (real HTTP, real Firestore emulator, mocked outbound fetch).
import { describe, it, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import { handleMcp } from '../src/mcp.js';
import { createStore } from '../src/store.js';
import { testDb, clearDb, createSite } from './helpers.mjs';

let db; let store; let server; let endpoint; let site;
before(async () => {
  db = testDb(); store = createStore(db);
  const app = express();
  app.use(express.json());
  app.all('/mcp', (req, res) => handleMcp(req, res, { store, fetchFn: (u, i) => site.fetchFn(u, i), githubFetch: async () => new Response('{}', { status: 404 }) }));
  await new Promise((r) => { server = app.listen(0, '127.0.0.1', r); });
  endpoint = `http://127.0.0.1:${server.address().port}/mcp`;
});
after(() => server.close());
beforeEach(async () => { await clearDb(); await db.doc('config/store').set({ freeAppsDefault: 1, contentVersion: 1 }); site = createSite(); site.wellKnown = null; });

let id = 0;
async function rpc(method, params = {}, headers = {}) {
  const res = await fetch(endpoint, { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream', 'x-forwarded-for': '203.0.113.7, 10.0.0.1', ...headers }, body: JSON.stringify({ jsonrpc: '2.0', id: ++id, method, params }) });
  return { res, body: await res.json() };
}
const call = async (name, args = {}) => {
  const { body } = await rpc('tools/call', { name, arguments: args });
  const text = body.result?.content?.[0]?.text;
  return { isError: Boolean(body.result?.isError), text, data: text && text.startsWith('{') ? JSON.parse(text) : null, error: body.error };
};

describe('MCP protocol (stateless, JSON)', () => {
  it('initialize returns instructions and no session id', async () => {
    const { res, body } = await rpc('initialize', { protocolVersion: '2025-03-26', capabilities: {}, clientInfo: { name: 't', version: '1' } });
    assert.equal(res.headers.get('mcp-session-id'), null);
    assert.equal(body.result.serverInfo.name, 'appero-store');
    assert.match(body.result.instructions, /language/i); assert.match(body.result.instructions, /secret|token|password/i);
  });
  it('lists the six tools, the prompt and the guide resource', async () => {
    const tools = (await rpc('tools/list')).body.result.tools.map((t) => t.name).sort();
    assert.deepEqual(tools, ['check_app', 'get_guide', 'get_status', 'list_categories', 'start_verification', 'submit_app']);
    assert.equal((await rpc('prompts/list')).body.result.prompts[0].name, 'submit_to_appero');
    assert.equal((await rpc('resources/list')).body.result.resources[0].uri, 'appero://guide');
    const g = (await rpc('resources/read', { uri: 'appero://guide' })).body.result.contents[0].text;
    assert.match(g, /well-known/); assert.match(g, /artifact/i);
  });
  it('GET and DELETE are refused (stateless)', async () => {
    assert.equal((await fetch(endpoint)).status, 405);
    assert.equal((await fetch(endpoint, { method: 'DELETE' })).status, 405);
  });
});

describe('tools', () => {
  it('get_guide and list_categories', async () => {
    const g = await call('get_guide'); assert.match(g.text, /start_verification/); assert.match(g.text, /developer-tools/);
    const c = await call('list_categories'); assert.ok(c.data.categories.find((x) => x.id === 'weather' && x.name.it));
  });

  it('check_app: rejects unsafe URLs, checks a live site, writes no app', async () => {
    assert.equal((await call('check_app', { url: 'http://example.com/' })).isError, true);
    assert.equal((await call('check_app', { url: 'https://127.0.0.1/' })).isError, true);
    const r = await call('check_app', { url: site.base });
    assert.equal(r.data.ok, true); assert.equal(r.data.result, 'pass'); assert.ok(r.data.score >= 80);
    assert.equal((await db.collection('apps').get()).size, 0);
  });

  it('full flow: start_verification, submit, status', async () => {
    const early = await call('submit_app', { url: site.base });
    assert.equal(early.data.ok, false); assert.match(early.data.message, /start_verification/);

    const v = await call('start_verification', { url: site.base });
    assert.equal(v.data.publishAt, 'https://app.example.com/.well-known/appero.json');
    const token = v.data.file.verification;
    assert.match(token, /^appero-/);
    assert.equal((await call('start_verification', { url: site.base })).data.file.verification, token);

    const complete = { ...createSite().wellKnown, verification: token };
    site.wellKnown = complete;
    const s = await call('submit_app', { url: site.base });
    assert.equal(s.data.ok, true, s.text); assert.equal(s.data.status, 'in_review');

    const st = await call('get_status', { url: site.base });
    assert.equal(st.data.found, true); assert.equal(st.data.status, 'in_review'); assert.ok(st.data.score >= 80);
    assert.match(st.data.next, /human review/);
    assert.equal((await call('get_status', { url: 'https://nobody.example.org/' })).data.found, false);
  });

  it('github.com URL: instructions when the repository does not qualify', async () => {
    const r = await call('submit_app', { url: 'https://github.com/someone/thing' });
    assert.equal(r.isError, true); assert.match(r.text, /not found|private/i);
    assert.match((await call('start_verification', { url: 'https://github.com/someone/thing' })).data.message, /appero-pwa/);
  });

  it('rate limit applies to check_app', async () => {
    for (let i = 0; i < 30; i++) await call('check_app', { url: 'https://nope.example.org/' });
    const r = await call('check_app', { url: 'https://nope.example.org/' });
    assert.equal(r.isError, true, r.text); assert.match(r.text, /Rate limit/);
    // a different client IP is unaffected
    const other = await rpc('tools/call', { name: 'check_app', arguments: { url: 'https://nope.example.org/' } }, { 'x-forwarded-for': '198.51.100.1, 10.0.0.1' });
    assert.notEqual(other.body.result.isError, true);
  });
});

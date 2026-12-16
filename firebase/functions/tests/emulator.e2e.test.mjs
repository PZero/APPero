// End to end over HTTP against the Functions emulator (started by `npm test -w firebase`).
import { describe, it, before } from 'node:test';
import assert from 'node:assert/strict';

const URL_ = process.env.FUNCTIONS_MCP_URL || 'http://127.0.0.1:5001/demo-appero/europe-west1/mcp';
const enabled = Boolean(process.env.FUNCTIONS_EMULATOR_HOST || process.env.FIREBASE_EMULATOR_HUB || process.env.FUNCTIONS_MCP_URL);
let id = 0;
const rpc = async (method, params = {}) => {
  const res = await fetch(URL_, { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream' }, body: JSON.stringify({ jsonrpc: '2.0', id: ++id, method, params }) });
  return { status: res.status, body: await res.json() };
};

describe('mcp function on the emulator', { skip: enabled ? false : 'Functions emulator not running (use npm test -w firebase)' }, () => {
  before(async () => {
    for (let i = 0; i < 30; i++) { try { await fetch(URL_, { method: 'GET' }); return; } catch { await new Promise((r) => setTimeout(r, 500)); } }
  });
  it('initialize, tools/list, list_categories', async () => {
    const init = await rpc('initialize', { protocolVersion: '2025-03-26', capabilities: {}, clientInfo: { name: 'e2e', version: '1' } });
    assert.equal(init.status, 200); assert.equal(init.body.result.serverInfo.name, 'appero-store');
    const list = await rpc('tools/list');
    assert.equal(list.body.result.tools.length, 6);
    const cats = await rpc('tools/call', { name: 'list_categories', arguments: {} });
    assert.ok(JSON.parse(cats.body.result.content[0].text).categories.length > 20);
  });
  it('get_status reads Firestore (unknown app) and check_app refuses non https', async () => {
    const st = await rpc('tools/call', { name: 'get_status', arguments: { url: 'https://unknown.example.org/' } });
    assert.equal(JSON.parse(st.body.result.content[0].text).found, false);
    const bad = await rpc('tools/call', { name: 'check_app', arguments: { url: 'http://example.com/' } });
    assert.equal(bad.body.result.isError, true);
  });
  it('GET is 405', async () => assert.equal((await fetch(URL_)).status, 405));
});

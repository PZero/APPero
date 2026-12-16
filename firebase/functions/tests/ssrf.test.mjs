import { describe, it, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { isPublicIp, guardedLookup, createSafeFetch, urlRefusal } from '../src/ssrf.js';
import { fetchChain } from '../../../tools/lib/http.js';

describe('isPublicIp', () => {
  it('rejects private, loopback, link-local, metadata and special ranges', () => {
    for (const ip of ['10.1.2.3', '127.0.0.1', '127.8.8.8', '169.254.169.254', '172.16.0.1', '172.31.255.255', '192.168.1.1', '0.0.0.0', '100.64.0.1', '224.0.0.1', '255.255.255.255', '198.18.0.5',
      '::1', '::', 'fe80::1', 'fc00::1', 'fd12:3456::1', 'ff02::1', '::ffff:127.0.0.1', '::ffff:10.0.0.1', '::ffff:7f00:1', '::ffff:a9fe:a9fe', '64:ff9b::1.2.3.4', '2002:7f00:1::1', 'not-an-ip', '']) {
      assert.equal(isPublicIp(ip), false, ip);
    }
  });
  it('accepts public addresses', () => {
    for (const ip of ['93.184.216.34', '8.8.8.8', '185.199.108.153', '2606:4700:4700::1111', '::ffff:8.8.8.8']) assert.equal(isPublicIp(ip), true, ip);
  });
});

describe('urlRefusal', () => {
  it('refuses http, ports, credentials, IP literals and local names', () => {
    for (const u of ['http://example.com', 'https://example.com:444/', 'https://a:b@example.com/', 'https://10.0.0.1/', 'https://[::1]/', 'https://localhost/', 'https://metadata.google.internal/', 'https://intranet/']) assert.ok(urlRefusal(u), u);
    assert.equal(urlRefusal('https://example.com:443/x'), null);
  });
});

const lookupWith = (list) => guardedLookup(async () => list);
const call = (lk, host, opts = {}) => new Promise((res) => lk(host, opts, (err, a, f) => res({ err, a, f })));

describe('guardedLookup (DNS check at connect time)', () => {
  it('refuses a host resolving to a private address, also if only one of many is private', async () => {
    assert.equal((await call(lookupWith([{ address: '10.0.0.5', family: 4 }]), 'evil.test')).err.code, 'ESSRF');
    assert.equal((await call(lookupWith([{ address: '93.184.216.34', family: 4 }, { address: '169.254.169.254', family: 4 }]), 'evil.test', { all: true })).err.code, 'ESSRF');
    assert.equal((await call(lookupWith([{ address: '::1', family: 6 }]), 'evil.test')).err.code, 'ESSRF');
  });
  it('allows public answers in both lookup shapes and refuses IP literals', async () => {
    const lk = lookupWith([{ address: '93.184.216.34', family: 4 }]);
    const single = await call(lk, 'ok.test'); assert.equal(single.a, '93.184.216.34'); assert.equal(single.f, 4);
    const all = await call(lk, 'ok.test', { all: true }); assert.deepEqual(all.a, [{ address: '93.184.216.34', family: 4 }]);
    assert.equal((await call(lk, '127.0.0.1')).err.code, 'ESSRF');
  });
  it('default fetch refuses localhost (real DNS) without connecting', async () => {
    const f = createSafeFetch();
    await assert.rejects(f('https://localhost/'), /refused/);
    await assert.rejects(f('http://example.com/'), /refused/);
    await assert.rejects(f('https://example.com:8443/'), /refused/);
  });
});

describe('safeFetch transport behaviour (local http server, guard bypassed on purpose)', () => {
  const seen = [];
  const server = http.createServer((req, res) => {
    seen.push(req.headers);
    if (req.url === '/big') { res.writeHead(200, { 'content-type': 'text/plain' }); res.write('a'.repeat(5000)); res.end('b'.repeat(5000)); return; }
    if (req.url === '/slow') return; // never answers
    if (req.url === '/redir') { res.writeHead(302, { location: '/redir' }); res.end(); return; }
    if (req.url === '/hop') { res.writeHead(302, { location: 'https://10.0.0.1/secret' }); res.end(); return; }
    res.writeHead(200, { 'content-type': 'text/html', 'set-cookie': 'a=b' }); res.end('hello');
  });
  const ready = new Promise((r) => server.listen(0, '127.0.0.1', r));
  after(() => { server.closeAllConnections?.(); server.close(); });
  const passthrough = (h, o, cb) => (o?.all ? cb(null, [{ address: '127.0.0.1', family: 4 }]) : cb(null, '127.0.0.1', 4));
  const mk = (extra = {}) => createSafeFetch({ transport: http, port: server.address().port, lookup: passthrough, ...extra });
  const u = (p) => `https://127.0.0.1${p}`; // port is overridden by the injected one

  it('returns status, headers and body; sends no cookie or authorization', async () => {
    await ready;
    const res = await mk()(u('/ok'), { redirect: 'manual' });
    assert.equal(res.status, 200); assert.equal(await res.text(), 'hello');
    assert.equal(seen.at(-1).cookie, undefined); assert.equal(seen.at(-1).authorization, undefined);
    assert.match(seen.at(-1)['user-agent'], /APPeroBot/);
  });
  it('caps the body', async () => {
    await ready;
    const res = await mk({ maxBytes: 1000 })(u('/big'));
    assert.equal((await res.text()).length, 1000);
  });
  it('times out', async () => {
    await ready;
    await assert.rejects(mk({ timeoutMs: 150 })(u('/slow')), /timeout/);
  });
  it('fetchChain stops after the redirect limit and refuses a hop to a private address', async () => {
    await ready;
    const loop = async () => new Response(null, { status: 302, headers: { location: '/r' } });
    const r = await fetchChain('https://a.example.com/r', { fetchFn: loop, maxRedirects: 3 });
    assert.equal(r.ok, false); assert.match(r.error, /more than 3 redirects/); assert.equal(r.redirects.length, 4); // 3 followed, the 4th refused
    const h = await fetchChain(u('/hop'), { fetchFn: mk(), maxRedirects: 3 });
    assert.match(h.error, /refused/);
  });
});

// SSRF protection for every outbound request made on behalf of a stranger.
//
// Rules: https only, port 443, no credentials in the URL, the host name is resolved by US
// (inside the socket `lookup`, so there is no gap between check and connect: DNS rebinding
// cannot swap the address) and every returned address must be public. Redirects are followed
// by fetchChain (tools/lib/http.js), one hop at a time, and each hop goes through this same
// code. No cookies or credentials are ever forwarded. 10 s timeout, 2 MB body cap.
import { BlockList, isIP } from 'node:net';
import dns from 'node:dns';
import https from 'node:https';
import { unsafeUrlReason, USER_AGENT } from '../../../tools/lib/http.js';

export const MAX_BYTES = 2_000_000;
export const TIMEOUT_MS = 10_000;
export const MAX_REDIRECTS = 3;

const blocked = new BlockList();
for (const [net, bits] of [
  ['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16],
  ['172.16.0.0', 12], ['192.0.0.0', 24], ['192.0.2.0', 24], ['192.88.99.0', 24], ['192.168.0.0', 16],
  ['198.18.0.0', 15], ['198.51.100.0', 24], ['203.0.113.0', 24], ['224.0.0.0', 4], ['240.0.0.0', 4],
]) blocked.addSubnet(net, bits, 'ipv4');
for (const [net, bits] of [
  ['::', 128], ['::1', 128], ['64:ff9b::', 96], ['64:ff9b:1::', 48], ['100::', 64], ['2001::', 32],
  ['2001:db8::', 32], ['2002::', 16], ['fc00::', 7], ['fe80::', 10], ['fec0::', 10], ['ff00::', 8],
]) blocked.addSubnet(net, bits, 'ipv6');

/** True only for a globally routable address. Anything unparsable is treated as unsafe. */
export function isPublicIp(address) {
  const family = isIP(address);
  if (!family) return false;
  if (family === 6) {
    // IPv4-mapped (::ffff:a.b.c.d or ::ffff:aabb:ccdd): judge the embedded IPv4 address
    const mapped = address.toLowerCase().match(/^::ffff:(?:(\d+\.\d+\.\d+\.\d+)|([0-9a-f]{1,4}):([0-9a-f]{1,4}))$/);
    if (mapped) {
      const v4 = mapped[1] || [parseInt(mapped[2], 16) >> 8, parseInt(mapped[2], 16) & 255, parseInt(mapped[3], 16) >> 8, parseInt(mapped[3], 16) & 255].join('.');
      return isPublicIp(v4);
    }
    return !blocked.check(address, 'ipv6');
  }
  return !blocked.check(address, 'ipv4');
}

/** Returns a reason string when a URL must not be fetched (syntax level, before any DNS). */
export function urlRefusal(value) {
  return unsafeUrlReason(value);
}

/**
 * Wraps a dns.lookup-like resolver so that it refuses non public addresses.
 * `resolve(host)` must return a list of { address, family }.
 */
export function guardedLookup(resolve = (host) => dns.promises.lookup(host, { all: true, verbatim: true })) {
  return (hostname, options, callback) => {
    if (typeof options === 'function') { callback = options; options = {}; }
    Promise.resolve(isIP(hostname) ? [{ address: hostname, family: isIP(hostname) }] : resolve(hostname)).then((list) => {
      if (!list?.length) return callback(Object.assign(new Error(`no address for ${hostname}`), { code: 'ENOTFOUND' }));
      const bad = list.find((a) => !isPublicIp(a.address));
      if (bad) return callback(Object.assign(new Error(`${hostname} resolves to a non-public address (${bad.address}); refused`), { code: 'ESSRF' }));
      if (options?.all) return callback(null, list);
      return callback(null, list[0].address, list[0].family);
    }, (err) => callback(err));
  };
}

/**
 * fetch-compatible function (subset used by tools/lib/http.js: redirect is always "manual").
 * `transport`, `port` and `lookup` are injectable for tests only; production uses the defaults.
 */
export function createSafeFetch({ lookup = guardedLookup(), transport = https, port = 443, maxBytes = MAX_BYTES, timeoutMs = TIMEOUT_MS } = {}) {
  return function safeFetch(input, init = {}) {
    const url = new URL(String(input));
    const reason = transport === https ? urlRefusal(url.href) : null;
    if (reason) return Promise.reject(new Error(`URL refused: ${reason}`));
    return new Promise((resolve, reject) => {
      const headers = { 'user-agent': USER_AGENT, accept: '*/*', 'accept-encoding': 'identity' }; // no cookies, no authorization
      const req = transport.request({
        protocol: transport === https ? url.protocol : 'http:', hostname: url.hostname, port, path: `${url.pathname}${url.search}`, method: 'GET',
        headers, lookup, servername: isIP(url.hostname) ? undefined : url.hostname, timeout: timeoutMs, agent: false,
      }, (res) => {
        const chunks = [];
        let size = 0;
        let done = false;
        const finish = () => {
          if (done) return;
          done = true;
          const body = Buffer.concat(chunks);
          const h = new Headers();
          for (const [k, v] of Object.entries(res.headers)) { if (v != null) h.set(k, Array.isArray(v) ? v.join(', ') : String(v)); }
          const nullBody = [101, 204, 205, 304].includes(res.statusCode) || (res.statusCode >= 300 && res.statusCode < 400);
          resolve(new Response(nullBody ? null : body, { status: res.statusCode, headers: h }));
        };
        res.on('data', (c) => {
          size += c.length;
          chunks.push(size > maxBytes ? c.subarray(0, c.length - (size - maxBytes)) : c);
          if (size >= maxBytes) { finish(); res.destroy(); }
        });
        res.on('end', finish);
        res.on('close', finish);
        res.on('error', (e) => { if (!done) { done = true; reject(e); } });
      });
      const abort = () => req.destroy(Object.assign(new Error(`timeout after ${timeoutMs} ms`), { name: 'TimeoutError' }));
      req.on('timeout', abort);
      req.on('error', reject);
      if (init.signal) {
        if (init.signal.aborted) return abort();
        init.signal.addEventListener('abort', abort, { once: true });
      }
      req.end();
    });
  };
}

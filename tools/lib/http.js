// HTTP helpers: redirect-aware fetch with timing and a basic SSRF guard.
// `fetchFn` and `clock` are injectable so tests never touch the network.

export const USER_AGENT = 'APPeroBot/0.1 (+https://pzero.github.io/APPero/)';
const REDIRECTS = new Set([301, 302, 303, 307, 308]);

/** Returns a reason string if the URL must not be fetched, otherwise null. */
export function unsafeUrlReason(value) {
  let u;
  try { u = new URL(value); } catch { return 'not a valid URL'; }
  if (u.protocol !== 'https:') return 'not HTTPS';
  if (u.username || u.password) return 'credentials in the URL';
  if (u.port && u.port !== '443') return 'non-standard port';
  const h = u.hostname.toLowerCase();
  if (h === 'localhost' || h.endsWith('.localhost') || h.endsWith('.local') || h.endsWith('.internal')) return 'local host name';
  if (/^\[.*\]$/.test(h)) return 'IPv6 literal';
  const m = h.match(/^(\d+)\.(\d+)\.(\d+)\.(\d+)$/);
  if (m) {
    const [a, b] = [Number(m[1]), Number(m[2])];
    if (a === 10 || a === 127 || a === 0 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168)) return 'private IP address';
    return 'IP address instead of a host name';
  }
  if (!h.includes('.')) return 'host name without a domain';
  return null;
}

/**
 * Fetch following redirects manually so each hop is recorded.
 * Never throws: failures are returned as { ok: false, error }.
 */
export async function fetchChain(url, { fetchFn = fetch, clock = () => performance.now(), maxRedirects = 5, timeoutMs = 10000, readBody = true, maxBytes = 2_000_000 } = {}) {
  const redirects = [];
  const t0 = clock();
  let current = url;
  for (let hop = 0; hop <= maxRedirects; hop++) {
    const unsafe = unsafeUrlReason(current);
    if (unsafe && hop > 0) return { ok: false, url, finalUrl: current, status: 0, redirects, timeMs: Math.round(clock() - t0), error: `redirect to ${current} refused (${unsafe})` };
    let res;
    try {
      res = await fetchFn(current, { redirect: 'manual', signal: AbortSignal.timeout(timeoutMs), headers: { 'user-agent': USER_AGENT, accept: '*/*' } });
    } catch (e) {
      const cause = e?.cause?.code || e?.cause?.message || e?.name || '';
      return { ok: false, url, finalUrl: current, status: 0, redirects, timeMs: Math.round(clock() - t0), error: `${e?.message || e}${cause ? ` (${cause})` : ''}` };
    }
    if (REDIRECTS.has(res.status)) {
      const loc = res.headers.get('location');
      await res.body?.cancel?.().catch(() => {});
      if (!loc) return { ok: false, url, finalUrl: current, status: res.status, redirects, timeMs: Math.round(clock() - t0), error: `redirect ${res.status} without Location header` };
      const next = new URL(loc, current).href;
      redirects.push({ from: current, status: res.status, to: next });
      current = next;
      continue;
    }
    let body = '';
    if (readBody) body = (await res.text().catch(() => '')).slice(0, maxBytes);
    else await res.body?.cancel?.().catch(() => {});
    return {
      ok: res.status >= 200 && res.status < 300,
      url, finalUrl: current, status: res.status, redirects,
      timeMs: Math.round(clock() - t0),
      contentType: (res.headers.get('content-type') || '').toLowerCase(),
      body,
    };
  }
  return { ok: false, url, finalUrl: current, status: 0, redirects, timeMs: Math.round(clock() - t0), error: `more than ${maxRedirects} redirects` };
}

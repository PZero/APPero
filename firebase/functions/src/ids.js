// Identifiers of the web entrance. Contract: docs/MODELLO-DATI.md.
import { urlRefusal } from './ssrf.js';

export const slugify = (text) =>
  String(text || '').normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60);

/**
 * Validates and normalises the URL of an app. Returns { ok, url, origin, host, path } or { ok:false, error }.
 * The fragment is dropped; a path without trailing slash is kept as given.
 */
export function parseAppUrl(value) {
  let u;
  try { u = new URL(String(value).trim()); } catch { return { ok: false, error: 'Not a valid URL.' }; }
  const refusal = urlRefusal(u.href);
  if (refusal) return { ok: false, error: `URL not accepted: ${refusal}. Use a public https:// address on a real domain, port 443.` };
  u.hash = '';
  return { ok: true, url: u.href, origin: u.origin, host: u.hostname.toLowerCase(), path: u.pathname, search: u.search };
}

export const orgIdOfHost = (host) => `web--${slugify(host.replace(/\./g, '-')) || 'site'}`;

export function pathSlug(path) {
  const slug = slugify(String(path).split('/').filter(Boolean).join('-'));
  return slug || 'root';
}

export function webIds(value) {
  const p = typeof value === 'string' ? parseAppUrl(value) : value;
  if (!p.ok) return p;
  const orgId = orgIdOfHost(p.host);
  return { ok: true, orgId, siteKey: orgId, appId: `${orgId}--${pathSlug(p.path)}`, origin: p.origin, host: p.host, url: p.url };
}

/** Same page for the purpose of "the submitted URL is the one declared in the file". */
export function sameAppUrl(a, b) {
  try {
    const x = new URL(a); const y = new URL(b);
    const norm = (u) => `${u.origin}${u.pathname.replace(/\/index\.html?$/, '/').replace(/\/+$/, '')}${u.search}`;
    return norm(x) === norm(y);
  } catch { return false; }
}

/** Public slug of a web app: slugified name, unique with -2, -3 ... `taken(slug)` returns the holder appId or null. */
export async function chooseWebSlug({ name, appId, taken }) {
  const base = slugify(name) || 'app';
  for (let i = 1; i < 200; i++) {
    const candidate = i === 1 ? base : `${base}-${i}`;
    const holder = await taken(candidate);
    if (!holder || holder === appId) return candidate;
  }
  return `${base}-${Date.now()}`;
}

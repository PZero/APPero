import { readFileSync, existsSync, statSync } from 'node:fs';
import path from 'node:path';
import { ROOT } from '../lib/paths.js';

export const STARTER_DIR = path.join(ROOT, 'kit', 'starter');
export const STARTER_URL = 'https://pzero.github.io/APPero-starter/';

const TYPES = { html: 'text/html; charset=utf-8', js: 'text/javascript', css: 'text/css', png: 'image/png', json: 'application/json', webmanifest: 'application/manifest+json', svg: 'image/svg+xml', md: 'text/markdown' };

/**
 * Fake fetch serving a directory under `base`. `overrides` maps a URL to a function or Response
 * (return null to simulate 404, throw to simulate network error). Never touches the network.
 */
export function dirFetch({ dir = STARTER_DIR, base = STARTER_URL, overrides = {}, log = [] } = {}) {
  return async (input) => {
    const url = String(input);
    log.push(url);
    if (url in overrides) {
      const o = overrides[url];
      const r = typeof o === 'function' ? await o(url) : o;
      if (r === null) return new Response('not found', { status: 404 });
      return r instanceof Response ? r : new Response(String(r), { status: 200, headers: { 'content-type': TYPES.html } });
    }
    if (!url.startsWith(base)) return new Response('not found', { status: 404 });
    const rel = decodeURIComponent(new URL(url).pathname.slice(new URL(base).pathname.length)) || 'index.html';
    const file = path.join(dir, rel);
    if (!existsSync(file) || !statSync(file).isFile()) return new Response('not found', { status: 404 });
    return new Response(readFileSync(file), { status: 200, headers: { 'content-type': TYPES[rel.split('.').pop()] || 'application/octet-stream' } });
  };
}

export const readStarterFile = async (rel) => {
  const f = path.join(STARTER_DIR, rel);
  return existsSync(f) ? readFileSync(f, 'utf8') : null;
};
export const starterAppero = () => readFileSync(path.join(STARTER_DIR, 'appero.json'), 'utf8');

export const ids = (result, level) => result.findings.filter((f) => !level || f.level === level).map((f) => f.id);

/** Fake clock advancing by `step` ms at each call. */
export const fakeClock = (step = 20) => { let t = 0; return () => (t += step); };

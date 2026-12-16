import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { initializeApp, getApps } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';

const here = path.dirname(fileURLToPath(import.meta.url));
export const STARTER_DIR = path.join(here, '..', '..', '..', 'kit', 'starter');
export const PROJECT = 'demo-appero-fn';

export function testDb() {
  if (!process.env.FIRESTORE_EMULATOR_HOST) throw new Error('FIRESTORE_EMULATOR_HOST is not set: run through `npm test -w firebase`');
  const app = getApps().find((a) => a.name === 'fn-tests') ?? initializeApp({ projectId: PROJECT }, 'fn-tests');
  const db = getFirestore(app);
  try { db.settings({ ignoreUndefinedProperties: true }); } catch { /* already set */ }
  return db;
}

export async function clearDb() {
  const res = await fetch(`http://${process.env.FIRESTORE_EMULATOR_HOST}/emulator/v1/projects/${PROJECT}/databases/(default)/documents`, { method: 'DELETE' });
  if (!res.ok) throw new Error(`clear failed ${res.status}`);
}

const TYPES = { html: 'text/html; charset=utf-8', js: 'text/javascript', css: 'text/css', png: 'image/png', json: 'application/json', webmanifest: 'application/manifest+json', md: 'text/markdown' };

/**
 * A fake site serving the starter PWA under `base`, plus a mutable well-known file.
 * `site.wellKnown` is the object served at /.well-known/appero.json (null = 404).
 */
export function createSite({ base = 'https://app.example.com/demo/', token = null, version = '1.0.0' } = {}) {
  const origin = new URL(base).origin;
  const site = {
    base, origin, log: [], overrides: {}, down: false,
    wellKnown: {
      url: base, category: 'health-fitness',
      subtitle: { it: 'Respira meglio', en: 'Breathe better' },
      description: { it: 'store/description.it.md', en: 'store/description.en.md' },
      languages: ['it', 'en'], privacyPolicy: `${base}privacy.html`, version,
      ...(token ? { verification: token } : {}),
    },
  };
  site.fetchFn = async (input) => {
    const url = String(input);
    site.log.push(url);
    if (site.down) throw new TypeError('fetch failed');
    if (url in site.overrides) { const o = site.overrides[url]; return o === null ? new Response('nf', { status: 404 }) : o; }
    if (url === `${origin}/.well-known/appero.json`) {
      return site.wellKnown == null ? new Response('nf', { status: 404 }) : new Response(typeof site.wellKnown === 'string' ? site.wellKnown : JSON.stringify(site.wellKnown), { status: 200, headers: { 'content-type': 'application/json' } });
    }
    if (!url.startsWith(base)) return new Response('nf', { status: 404 });
    const rel = decodeURIComponent(new URL(url).pathname.slice(new URL(base).pathname.length)) || 'index.html';
    try { return new Response(readFileSync(path.join(STARTER_DIR, rel)), { status: 200, headers: { 'content-type': TYPES[rel.split('.').pop()] || 'application/octet-stream' } }); }
    catch { return new Response('nf', { status: 404 }); }
  };
  return site;
}

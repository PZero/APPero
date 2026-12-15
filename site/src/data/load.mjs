// Build-time data loader. Plain ESM so that Astro pages and the CI scripts share it.
// Source: Firestore through the Admin SDK when FIREBASE_SERVICE_ACCOUNT (JSON string)
// is set, otherwise the fixtures in ./fixtures/. Only PUBLIC data is returned
// (published apps, their latest check, their org).
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const here = path.dirname(fileURLToPath(import.meta.url));

function toIso(value) {
  if (value == null) return value;
  if (typeof value.toDate === 'function') return value.toDate().toISOString();
  if (value instanceof Date) return value.toISOString();
  if (Array.isArray(value)) return value.map(toIso);
  if (typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, toIso(v)]));
  return value;
}

function readJson(rel) {
  return JSON.parse(readFileSync(path.join(here, rel), 'utf8'));
}

export function loadCategories() {
  const raw = readJson('../../../kit/categories.json').categories;
  return raw.map((c, i) => ({ id: c.id, name: c.name, order: i, ...(c.parent ? { parent: c.parent } : {}) }));
}

async function fromFirestore(serviceAccountJson) {
  const { initializeApp, cert, getApps } = await import('firebase-admin/app');
  const { getFirestore } = await import('firebase-admin/firestore');
  const app = getApps()[0] ?? initializeApp({ credential: cert(JSON.parse(serviceAccountJson)) });
  const db = getFirestore(app);

  const cfgSnap = await db.doc('config/store').get();
  const config = cfgSnap.exists ? toIso(cfgSnap.data()) : { rulesVersion: '2027.1', contentVersion: 0 };

  const appsSnap = await db.collection('apps').where('status', '==', 'published').get();
  const apps = [];
  const orgs = {};
  for (const doc of appsSnap.docs) {
    const a = { id: doc.id, ...toIso(doc.data()) };
    let check = null;
    if (a.quality?.checkId) {
      const c = await doc.ref.collection('checks').doc(a.quality.checkId).get();
      if (c.exists) check = { id: c.id, ...toIso(c.data()) };
    }
    if (!check) {
      const q = await doc.ref.collection('checks').orderBy('finishedAt', 'desc').limit(1).get();
      if (!q.empty) check = { id: q.docs[0].id, ...toIso(q.docs[0].data()) };
    }
    a.checks = check ? [check] : [];
    apps.push(a);
    if (!orgs[a.orgId]) {
      const o = await db.doc(`orgs/${a.orgId}`).get();
      orgs[a.orgId] = o.exists ? toIso(o.data()) : { name: a.orgId, githubLogin: a.orgId };
    }
  }
  return { config, orgs, apps };
}

/** Returns { config, categories, orgs, apps, source }. Never throws on missing credentials. */
export async function loadPublicData() {
  const sa = process.env.FIREBASE_SERVICE_ACCOUNT;
  let base;
  let source;
  if (sa && sa.trim()) {
    base = await fromFirestore(sa);
    source = 'firestore';
  } else {
    base = readJson('./fixtures/store.json');
    source = 'fixtures';
  }
  const apps = [...base.apps]
    .filter((a) => a.status === 'published' && a.listing)
    .sort((a, b) => String(b.publishedAt ?? '').localeCompare(String(a.publishedAt ?? '')));
  return { config: base.config, categories: loadCategories(), orgs: base.orgs, apps, source };
}

function stable(value) {
  if (Array.isArray(value)) return value.map(stable);
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.keys(value).sort().map((k) => [k, stable(value[k])]));
  }
  return value;
}

/** Hash of the public data that ends up in the static pages. */
export function hashPublicData(data) {
  const subset = { rulesVersion: data.config?.rulesVersion, categories: data.categories, orgs: data.orgs, apps: data.apps };
  return createHash('sha256').update(JSON.stringify(stable(subset))).digest('hex').slice(0, 16);
}

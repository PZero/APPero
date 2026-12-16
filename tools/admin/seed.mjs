// Idempotent seed of config/store and categories/{id}.
// Usage: npm run admin:seed   (needs GOOGLE_APPLICATION_CREDENTIALS or emulator env)
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { init } from './lib.mjs';

const CATEGORIES_FILE = new URL('../../kit/categories.json', import.meta.url);

export const DEFAULT_CONFIG = {
  freeAppsDefault: 1,
  freeReviewRounds: 2,
  rulesVersion: '2027.1',
  languages: ['it', 'en'],
  contentVersion: 1,
};

export async function seed(db, log = console.log) {
  // config/store: create only the missing keys, never overwrite values an admin changed.
  const ref = db.doc('config/store');
  const snap = await ref.get();
  const current = snap.exists ? snap.data() : {};
  const missing = Object.fromEntries(Object.entries(DEFAULT_CONFIG).filter(([k]) => !(k in current)));
  if (Object.keys(missing).length) await ref.set(missing, { merge: true });
  log(`config/store: ${Object.keys(missing).length} default key(s) added`);

  // categories: kit/categories.json is the source of truth for names, order and parent.
  const { categories } = JSON.parse(readFileSync(CATEGORIES_FILE, 'utf8'));
  const batch = db.batch();
  categories.forEach((c, i) => {
    const data = { name: c.name, order: i + 1 };
    if (c.parent) data.parent = c.parent;
    if (c.icon) data.icon = c.icon;
    batch.set(db.doc(`categories/${c.id}`), data, { merge: true });
  });
  await batch.commit();
  log(`categories: ${categories.length} upserted`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { db } = init();
  await seed(db);
}

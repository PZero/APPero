// Local demo data for the emulators. Run while `npm run emulators` is up:
//   npm run seed:emulator -w firebase
// Creates config + categories (via tools/admin/seed), two orgs, apps in different
// states and one admin user (admin@example.test / password "admin1234", emulator only).
process.env.FIRESTORE_EMULATOR_HOST ||= '127.0.0.1:8080';
process.env.FIREBASE_AUTH_EMULATOR_HOST ||= '127.0.0.1:9099';

const { init } = await import('../tools/admin/lib.mjs');
const { seed } = await import('../tools/admin/seed.mjs');
const { setRole } = await import('../tools/admin/set-role.mjs');

const { db, auth } = init();
await seed(db);

const now = Date.now();
const ts = (d = 0) => new Date(now - d * 86400000);

const orgs = {
  'demo-studio': { githubLogin: 'demo-studio', githubId: 1001, type: 'organization', name: 'Demo Studio', avatarUrl: 'https://example.test/a1.png' },
  'jane-dev': { githubLogin: 'jane-dev', githubId: 1002, type: 'user', name: 'Jane Dev', avatarUrl: 'https://example.test/a2.png' },
};
for (const [id, o] of Object.entries(orgs)) {
  await db.doc(`orgs/${id}`).set({ ...o, plan: 'free', bonuses: [], createdAt: ts(30) }, { merge: true });
}

function app(owner, name, status, category, extra = {}) {
  return {
    orgId: owner,
    slug: name,
    repo: { owner, name, id: Math.floor(Math.random() * 1e6), url: `https://github.com/${owner}/${name}`, defaultBranch: 'main' },
    url: `https://${owner}.github.io/${name}/`,
    status,
    listing: {
      name: name.replace(/-/g, ' '), shortName: name.slice(0, 12),
      subtitle: { it: 'App di prova', en: 'Sample app' }, description: { it: 'Descrizione di prova', en: 'Sample description' },
      category, languages: ['it', 'en'], iconUrl: `https://${owner}.github.io/${name}/icon-512.png`, screenshots: [],
      privacyPolicy: `https://${owner}.github.io/${name}/privacy`, support: `https://github.com/${owner}/${name}/issues`,
      themeColor: '#0a7a5a', backgroundColor: '#ffffff',
    },
    release: { tag: 'v1.0.0', name: 'v1.0.0', publishedAt: ts(5), notes: { en: 'First release' }, url: `https://github.com/${owner}/${name}/releases/tag/v1.0.0` },
    quality: { score: 92, blocking: 0, rulesVersion: '2027.1', checkedAt: ts(4), checkId: 'c1' },
    contentVersion: 1, createdAt: ts(6), updatedAt: ts(4),
    ...extra,
  };
}

const apps = {
  'demo-studio--meteo': app('demo-studio', 'meteo', 'published', 'weather', {
    review: { decision: 'approved', notes: 'Ottima', by: 'seed', at: ts(3) }, publishedAt: ts(3) }),
  'demo-studio--taccuino': app('demo-studio', 'taccuino', 'in_review', 'productivity'),
  'jane-dev--sudoku': app('jane-dev', 'sudoku', 'published', 'games-puzzle', {
    review: { decision: 'approved', notes: 'Bello', by: 'seed', at: ts(2) }, publishedAt: ts(2) }),
  'jane-dev--rotta': app('jane-dev', 'rotta', 'rejected', 'utilities', {
    quality: { score: 40, blocking: 2, rulesVersion: '2027.1', checkedAt: ts(1), checkId: 'c1' } }),
};
for (const [id, a] of Object.entries(apps)) {
  await db.doc(`apps/${id}`).set(a);
  await db.doc(`apps/${id}/checks/c1`).set({
    trigger: 'discovery', releaseTag: 'v1.0.0', startedAt: ts(4), finishedAt: ts(4), rulesVersion: '2027.1',
    result: a.quality.blocking ? 'fail' : 'pass', score: a.quality.score,
    areas: { reachability: { score: 100 }, installability: { score: 90 }, listing: { score: 85 } },
    findings: a.quality.blocking ? [{ id: 'reach-001', area: 'reachability', level: 'blocking', title: 'URL non raggiungibile', why: 'Link non funzionante', evidence: 'HTTP 404', fix: 'Pubblica il sito', docsUrl: '' }] : [],
  });
}
for (const [org, uid, role] of [['demo-studio', 'seed-owner-1', 'owner'], ['jane-dev', 'seed-owner-2', 'owner']]) {
  await db.doc(`orgs/${org}/members/${uid}`).set({ role, githubLogin: org, addedAt: ts(30) });
}

const email = 'admin@example.test';
let user;
try { user = await auth.getUserByEmail(email); }
catch { user = await auth.createUser({ email, password: 'admin1234', displayName: 'Admin Demo', emailVerified: true }); }
await setRole(auth, { uid: user.uid, role: 'admin' });
await db.doc(`users/${user.uid}`).set({ displayName: 'Admin Demo', lang: 'it', createdAt: ts(30) }, { merge: true });

console.log(`Seed done: 2 orgs, ${Object.keys(apps).length} apps, admin user ${email} (uid ${user.uid}).`);

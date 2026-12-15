// Storage adapters: in-memory (dry run, tests) and Firestore (Admin SDK, emulator or real).

export function createMemoryStore(seed = {}) {
  const apps = new Map(Object.entries(seed.apps ?? {}));
  const orgs = new Map(Object.entries(seed.orgs ?? {}));
  const ops = { orgs: {}, apps: {}, checks: {}, runs: [], contentVersionBumps: 0 };
  return {
    kind: 'memory',
    ops,
    async getApp(id) { return apps.get(id) ?? null; },
    async getOrg(id) { return orgs.get(id) ?? null; },
    async getAppIdBySlug(slug) { for (const [id, a] of apps) if (a.slug === slug) return id; return null; },
    async listApps() { return [...apps].map(([id, data]) => ({ id, ...data })); },
    async setOrg(id, data) { orgs.set(id, { ...(orgs.get(id) ?? {}), ...data }); ops.orgs[id] = data; },
    async setApp(id, data) { apps.set(id, data); ops.apps[id] = data; },
    async setCheck(appId, checkId, data) { ops.checks[`${appId}/${checkId}`] = data; },
    async addRun(runId, data) { ops.runs.push({ id: runId, ...data }); },
    async bumpContentVersion() { ops.contentVersionBumps += 1; },
  };
}

export async function createFirestoreStore({ projectId } = {}) {
  const { initializeApp, applicationDefault, getApps } = await import('firebase-admin/app');
  const { getFirestore, FieldValue } = await import('firebase-admin/firestore');
  if (!getApps().length) {
    if (process.env.FIRESTORE_EMULATOR_HOST) initializeApp({ projectId: projectId || process.env.GCLOUD_PROJECT || 'demo-appero' });
    else initializeApp({ credential: applicationDefault(), ...(projectId ? { projectId } : {}) });
  }
  const db = getFirestore();
  db.settings({ ignoreUndefinedProperties: true });
  return {
    kind: process.env.FIRESTORE_EMULATOR_HOST ? 'emulator' : 'firestore',
    async getApp(id) { const s = await db.doc(`apps/${id}`).get(); return s.exists ? s.data() : null; },
    async getOrg(id) { const s = await db.doc(`orgs/${id}`).get(); return s.exists ? s.data() : null; },
    async getAppIdBySlug(slug) { const q = await db.collection('apps').where('slug', '==', slug).limit(1).get(); return q.empty ? null : q.docs[0].id; },
    async listApps() { return (await db.collection('apps').get()).docs.map((d) => ({ id: d.id, ...d.data() })); },
    async setOrg(id, data) { await db.doc(`orgs/${id}`).set(data, { merge: true }); },
    async setApp(id, data) { await db.doc(`apps/${id}`).set(data); },
    async setCheck(appId, checkId, data) { await db.doc(`apps/${appId}/checks/${checkId}`).set(data); },
    async addRun(runId, data) { await db.doc(`discoveryRuns/${runId}`).set(data); },
    async bumpContentVersion() { await db.doc('config/store').set({ contentVersion: FieldValue.increment(1) }, { merge: true }); },
  };
}

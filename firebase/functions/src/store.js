// Firestore adapter (Admin SDK). Same interface as tools/discover/store.js so the
// existing discovery logic can run unchanged, plus a few helpers for the web entrance.
import { FieldValue } from 'firebase-admin/firestore';

export function createStore(db) {
  return {
    kind: 'firestore',
    db,
    async getApp(id) { const s = await db.doc(`apps/${id}`).get(); return s.exists ? s.data() : null; },
    async getOrg(id) { const s = await db.doc(`orgs/${id}`).get(); return s.exists ? s.data() : null; },
    async getAppIdBySlug(slug) { const q = await db.collection('apps').where('slug', '==', slug).limit(1).get(); return q.empty ? null : q.docs[0].id; },
    async listApps() { return (await db.collection('apps').get()).docs.map((d) => ({ id: d.id, ...d.data() })); },
    async listAppsByOrg(orgId) { return (await db.collection('apps').where('orgId', '==', orgId).get()).docs.map((d) => ({ id: d.id, ...d.data() })); },
    async listWebApps(statuses) {
      const q = await db.collection('apps').where('status', 'in', statuses).get();
      return q.docs.map((d) => ({ id: d.id, ...d.data() })).filter((a) => a.source?.type === 'web');
    },
    async lastCheck(appId) {
      const q = await db.collection(`apps/${appId}/checks`).orderBy('finishedAt', 'desc').limit(1).get();
      return q.empty ? null : { id: q.docs[0].id, ...q.docs[0].data() };
    },
    async getConfig() { const s = await db.doc('config/store').get(); return s.exists ? s.data() : {}; },
    async setOrg(id, data) { await db.doc(`orgs/${id}`).set(data, { merge: true }); },
    async setApp(id, data) { await db.doc(`apps/${id}`).set(data); },
    async setCheck(appId, checkId, data) { await db.doc(`apps/${appId}/checks/${checkId}`).set(data); },
    async addRun(runId, data) { await db.doc(`discoveryRuns/${runId}`).set(data); },
    async bumpContentVersion() { await db.doc('config/store').set({ contentVersion: FieldValue.increment(1) }, { merge: true }); },
  };
}

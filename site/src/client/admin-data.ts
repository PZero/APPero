// Data layer of the review panel. Two backends with the same shape:
//  - Firestore (real, per firebase/firestore.rules)
//  - in-memory demo (PUBLIC_DEMO_ADMIN=true, for local preview only)
import { collection, doc, getDoc, getDocs, serverTimestamp, updateDoc } from 'firebase/firestore';
import { db } from './firebase';

const DEMO = import.meta.env.PUBLIC_DEMO_ADMIN === 'true';
import type { AppDoc, AppStatus, Check, Localized } from '../data/types';

export interface DecisionInput { decision: 'approved' | 'rejected'; notes: string; publicNote?: Localized; uid: string }

export interface AdminStore {
  listApps(): Promise<AppDoc[]>;
  getCheck(app: AppDoc): Promise<Check | null>;
  orgName(orgId: string): string;
  decide(app: AppDoc, d: DecisionInput): Promise<void>;
  setStatus(app: AppDoc, status: AppStatus): Promise<void>;
}

function iso(v: unknown): unknown {
  if (v && typeof (v as { toDate?: unknown }).toDate === 'function') return (v as { toDate(): Date }).toDate().toISOString();
  if (Array.isArray(v)) return v.map(iso);
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, iso(x)]));
  return v;
}

function firestoreStore(): AdminStore {
  const orgs = new Map<string, string>();
  const checks = new Map<string, Check | null>();
  return {
    async listApps() {
      const [apps, orgSnap] = await Promise.all([getDocs(collection(db(), 'apps')), getDocs(collection(db(), 'orgs'))]);
      for (const o of orgSnap.docs) orgs.set(o.id, (o.data().name as string) ?? o.id);
      const list = apps.docs.map((d) => ({ id: d.id, ...(iso(d.data()) as object) }) as AppDoc);
      // Checks of the apps that matter, in parallel (Phase 0: a handful).
      await Promise.all(list.map((a) => this.getCheck(a).catch(() => null)));
      return list;
    },
    async getCheck(app) {
      if (checks.has(app.id)) return checks.get(app.id) ?? null;
      let c: Check | null = null;
      if (app.quality?.checkId) {
        const s = await getDoc(doc(db(), 'apps', app.id, 'checks', app.quality.checkId));
        if (s.exists()) c = { id: s.id, ...(iso(s.data()) as object) } as Check;
      }
      checks.set(app.id, c);
      return c;
    },
    orgName: (id) => orgs.get(id) ?? id,
    async decide(app, d) {
      const approve = d.decision === 'approved';
      const review: Record<string, unknown> = { decision: d.decision, notes: d.notes, by: d.uid, at: serverTimestamp() };
      const pn = Object.fromEntries(Object.entries(d.publicNote ?? {}).filter(([, v]) => v && v.trim()));
      if (Object.keys(pn).length) review.publicNote = pn;
      await updateDoc(doc(db(), 'apps', app.id), {
        status: approve ? 'published' : 'rejected', review, updatedAt: serverTimestamp(), ...(approve ? { publishedAt: serverTimestamp() } : {}),
      });
    },
    async setStatus(app, status) {
      await updateDoc(doc(db(), 'apps', app.id), { status, updatedAt: serverTimestamp() });
    },
  };
}

async function demoStore(): Promise<AdminStore> {
  const [pub, extra] = await Promise.all([import('../data/fixtures/store.json'), import('../data/fixtures/admin-demo.json')]);
  const apps: AppDoc[] = structuredClone([...(extra.default.apps as unknown as AppDoc[]), ...(pub.default.apps as unknown as AppDoc[])]);
  const orgNames = new Map<string, string>(Object.entries(pub.default.orgs as Record<string, { name: string }>).map(([k, v]) => [k, v.name]));
  for (const a of apps) if (a.orgName) orgNames.set(a.orgId, a.orgName);
  return {
    async listApps() { return apps; },
    async getCheck(app) { return app.checks?.[0] ?? null; },
    orgName: (id) => orgNames.get(id) ?? id,
    async decide(app, d) {
      const now = new Date().toISOString();
      app.status = d.decision === 'approved' ? 'published' : 'rejected';
      app.review = { decision: d.decision, notes: d.notes, by: d.uid, at: now, ...(d.publicNote ? { publicNote: d.publicNote } : {}) };
      app.updatedAt = now;
    },
    async setStatus(app, status) { app.status = status; app.updatedAt = new Date().toISOString(); },
  };
}

export async function createStore(): Promise<AdminStore> {
  if (DEMO) return demoStore();
  return firestoreStore();
}

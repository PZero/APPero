import { describe, it, before, after, beforeEach } from 'node:test';
import { assertSucceeds, assertFails } from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc, updateDoc, deleteDoc, collection, getDocs, query, where, serverTimestamp } from 'firebase/firestore';
import { makeEnv, ctx } from './helpers.mjs';

let env;
before(async () => { env = await makeEnv('demo-appero-fs'); });
after(async () => { await env.cleanup(); });

beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (c) => {
    const db = c.firestore();
    await setDoc(doc(db, 'config/store'), { freeAppsDefault: 1, rulesVersion: '2027.1', languages: ['it', 'en'], contentVersion: 1 });
    await setDoc(doc(db, 'categories/books'), { name: { it: 'Libri', en: 'Books' }, order: 1 });
    await setDoc(doc(db, 'orgs/acme'), { githubLogin: 'acme', plan: 'free', bonuses: [] });
    await setDoc(doc(db, 'orgs/acme/members/member1'), { role: 'owner', githubLogin: 'm1' });
    await setDoc(doc(db, 'apps/acme--pub'), { orgId: 'acme', status: 'published', listing: { name: 'Pub' }, contentVersion: 1 });
    await setDoc(doc(db, 'apps/acme--rev'), { orgId: 'acme', status: 'in_review', listing: { name: 'Rev' }, contentVersion: 1 });
    await setDoc(doc(db, 'apps/acme--pub/checks/c1'), { result: 'pass' });
    await setDoc(doc(db, 'apps/acme--rev/checks/c2'), { result: 'pass' });
    await setDoc(doc(db, 'apps/acme--rev/reviews/r0001'), { number: 1, status: 'done', overall: 80, results: [], summary: { it: 'ok', en: 'ok' } });
    await setDoc(doc(db, 'apps/acme--rev/reviews/r0003'), { number: 3, status: 'awaiting_approval', trigger: 'resubmit' });
    await setDoc(doc(db, 'apps/acme--rev/reviews/r0001/private/admin'), { injectionSuspected: false });
    await setDoc(doc(db, 'users/u1'), { displayName: 'U1', lang: 'it' });
    await setDoc(doc(db, 'discoveryRuns/r1'), { found: 1 });
  });
});

const member = () => ctx.user(env, 'member1');
const REVIEW = (by) => ({ decision: 'approved', notes: 'ok', by, at: 1 });

describe('config/store', () => {
  it('anyone reads', () => assertSucceeds(getDoc(doc(ctx.anon(env), 'config/store'))));
  it('admin writes', () => assertSucceeds(updateDoc(doc(ctx.admin(env), 'config/store'), { freeAppsDefault: 3 })));
  it('user cannot write', () => assertFails(updateDoc(doc(ctx.user(env), 'config/store'), { freeAppsDefault: 3 })));
  it('reviewer cannot write', () => assertFails(updateDoc(doc(ctx.reviewer(env), 'config/store'), { freeAppsDefault: 3 })));
  it('anon cannot write', () => assertFails(updateDoc(doc(ctx.anon(env), 'config/store'), { freeAppsDefault: 3 })));
});

describe('categories', () => {
  it('anyone reads', () => assertSucceeds(getDocs(collection(ctx.anon(env), 'categories'))));
  it('admin writes', () => assertSucceeds(setDoc(doc(ctx.admin(env), 'categories/news'), { name: { it: 'N', en: 'N' }, order: 2 })));
  it('user cannot write', () => assertFails(setDoc(doc(ctx.user(env), 'categories/news'), { order: 2 })));
  it('admin deletes, user cannot', async () => {
    await assertFails(deleteDoc(doc(ctx.user(env), 'categories/books')));
    await assertSucceeds(deleteDoc(doc(ctx.admin(env), 'categories/books')));
  });
});

describe('orgs', () => {
  it('anyone reads', () => assertSucceeds(getDoc(doc(ctx.anon(env), 'orgs/acme'))));
  it('admin updates bonuses and plan', () =>
    assertSucceeds(updateDoc(doc(ctx.admin(env), 'orgs/acme'), { bonuses: [{ value: 2, reason: 'x', by: 'adm', at: 1 }], plan: 'pro' })));
  it('admin cannot update other fields', () => assertFails(updateDoc(doc(ctx.admin(env), 'orgs/acme'), { name: 'Hack' })));
  it('admin cannot create or delete (system only)', async () => {
    await assertFails(setDoc(doc(ctx.admin(env), 'orgs/new'), { githubLogin: 'new' }));
    await assertFails(deleteDoc(doc(ctx.admin(env), 'orgs/acme')));
  });
  it('member cannot update bonuses', () => assertFails(updateDoc(doc(member(), 'orgs/acme'), { bonuses: [{ value: 99 }] })));
  it('user and anon cannot write', async () => {
    await assertFails(updateDoc(doc(ctx.user(env), 'orgs/acme'), { plan: 'pro' }));
    await assertFails(setDoc(doc(ctx.anon(env), 'orgs/x'), { plan: 'pro' }));
  });
});

describe('orgs/{orgId}/members', () => {
  it('member reads', () => assertSucceeds(getDoc(doc(member(), 'orgs/acme/members/member1'))));
  it('admin reads and writes', async () => {
    await assertSucceeds(getDoc(doc(ctx.admin(env), 'orgs/acme/members/member1')));
    await assertSucceeds(setDoc(doc(ctx.admin(env), 'orgs/acme/members/u9'), { role: 'editor', githubLogin: 'u9' }));
  });
  it('non-member cannot read', () => assertFails(getDoc(doc(ctx.user(env, 'stranger'), 'orgs/acme/members/member1'))));
  it('anon cannot read', () => assertFails(getDoc(doc(ctx.anon(env), 'orgs/acme/members/member1'))));
  it('member cannot write (no self-promotion)', async () => {
    await assertFails(updateDoc(doc(member(), 'orgs/acme/members/member1'), { role: 'admin' }));
    await assertFails(setDoc(doc(ctx.user(env, 'stranger'), 'orgs/acme/members/stranger'), { role: 'owner' }));
  });
  it('reviewer is not admin: cannot write', () =>
    assertFails(setDoc(doc(ctx.reviewer(env), 'orgs/acme/members/u9'), { role: 'editor' })));
});

describe('apps read', () => {
  it('anon reads published', () => assertSucceeds(getDoc(doc(ctx.anon(env), 'apps/acme--pub'))));
  it('anon lists published only via filtered query', async () => {
    await assertSucceeds(getDocs(query(collection(ctx.anon(env), 'apps'), where('status', '==', 'published'))));
    await assertFails(getDocs(collection(ctx.anon(env), 'apps')));
  });
  it('anon and stranger cannot read non-published', async () => {
    await assertFails(getDoc(doc(ctx.anon(env), 'apps/acme--rev')));
    await assertFails(getDoc(doc(ctx.user(env, 'stranger'), 'apps/acme--rev')));
  });
  it('member, admin, reviewer read non-published', async () => {
    await assertSucceeds(getDoc(doc(member(), 'apps/acme--rev')));
    await assertSucceeds(getDoc(doc(ctx.admin(env), 'apps/acme--rev')));
    await assertSucceeds(getDoc(doc(ctx.reviewer(env), 'apps/acme--rev')));
  });
});

describe('apps write', () => {
  it('nobody creates or deletes from client', async () => {
    for (const db of [ctx.anon(env), ctx.user(env), member(), ctx.reviewer(env), ctx.admin(env)]) {
      await assertFails(setDoc(doc(db, 'apps/acme--new'), { orgId: 'acme', status: 'published' }));
      await assertFails(deleteDoc(doc(db, 'apps/acme--rev')));
    }
  });
  it('member and user cannot update', async () => {
    await assertFails(updateDoc(doc(member(), 'apps/acme--rev'), { status: 'published' }));
    await assertFails(updateDoc(doc(ctx.user(env), 'apps/acme--rev'), { status: 'published' }));
  });
  it('reviewer approves in_review -> published with own review', () =>
    assertSucceeds(updateDoc(doc(ctx.reviewer(env), 'apps/acme--rev'), { status: 'published', review: REVIEW('rev'), updatedAt: 2 })));
  it('reviewer rejects in_review', () =>
    assertSucceeds(updateDoc(doc(ctx.reviewer(env), 'apps/acme--rev'), { status: 'rejected', review: { ...REVIEW('rev'), decision: 'rejected' } })));
  it('reviewer cannot forge review.by', () =>
    assertFails(updateDoc(doc(ctx.reviewer(env), 'apps/acme--rev'), { status: 'published', review: REVIEW('someone-else') })));
  it('reviewer cannot touch other fields', () =>
    assertFails(updateDoc(doc(ctx.reviewer(env), 'apps/acme--rev'), { status: 'published', review: REVIEW('rev'), url: 'https://evil' })));
  it('reviewer cannot publish a non in_review app', async () => {
    await env.withSecurityRulesDisabled((c) => updateDoc(doc(c.firestore(), 'apps/acme--rev'), { status: 'checking' }));
    await assertFails(updateDoc(doc(ctx.reviewer(env), 'apps/acme--rev'), { status: 'published', review: REVIEW('rev') }));
  });
  it('reviewer cannot suspend a published app', () =>
    assertFails(updateDoc(doc(ctx.reviewer(env), 'apps/acme--pub'), { status: 'suspended' })));
  it('admin changes status/review/updatedAt, even suspend', async () => {
    await assertSucceeds(updateDoc(doc(ctx.admin(env), 'apps/acme--pub'), { status: 'suspended', updatedAt: 5 }));
    await assertSucceeds(updateDoc(doc(ctx.admin(env), 'apps/acme--rev'), { status: 'published', review: REVIEW('adm') }));
  });
  it('admin cannot set invalid status or other fields', async () => {
    await assertFails(updateDoc(doc(ctx.admin(env), 'apps/acme--rev'), { status: 'bogus' }));
    await assertFails(updateDoc(doc(ctx.admin(env), 'apps/acme--rev'), { 'listing.name': 'X' }));
  });
});

describe('apps/{appId}/reviews (AI review rounds)', () => {
  const APPROVAL = (by) => ({ approval: { by, at: serverTimestamp() } });
  it('anyone reads a round, even of a non-published app (public data, same policy as get_status)', async () => {
    await assertSucceeds(getDoc(doc(ctx.anon(env), 'apps/acme--rev/reviews/r0001')));
    await assertSucceeds(getDoc(doc(ctx.user(env, 'stranger'), 'apps/acme--rev/reviews/r0001')));
    await assertSucceeds(getDocs(collection(ctx.anon(env), 'apps/acme--rev/reviews')));
  });
  it('private part is staff only', async () => {
    await assertFails(getDoc(doc(ctx.anon(env), 'apps/acme--rev/reviews/r0001/private/admin')));
    await assertFails(getDoc(doc(member(), 'apps/acme--rev/reviews/r0001/private/admin')));
    await assertSucceeds(getDoc(doc(ctx.admin(env), 'apps/acme--rev/reviews/r0001/private/admin')));
    await assertSucceeds(getDoc(doc(ctx.reviewer(env), 'apps/acme--rev/reviews/r0001/private/admin')));
  });
  it('nobody creates, deletes or writes private from the client, admin included', async () => {
    for (const db of [ctx.anon(env), ctx.user(env), member(), ctx.reviewer(env), ctx.admin(env)]) {
      await assertFails(setDoc(doc(db, 'apps/acme--rev/reviews/r0009'), { status: 'queued' }));
      await assertFails(deleteDoc(doc(db, 'apps/acme--rev/reviews/r0001')));
      await assertFails(setDoc(doc(db, 'apps/acme--rev/reviews/r0001/private/admin'), { x: 1 }));
    }
  });
  it('admin approves a round that awaits approval (own uid, server timestamp)', () =>
    assertSucceeds(updateDoc(doc(ctx.admin(env), 'apps/acme--rev/reviews/r0003'), APPROVAL('adm'))));
  it('approval cannot be forged for someone else, or by non-admins', async () => {
    await assertFails(updateDoc(doc(ctx.admin(env), 'apps/acme--rev/reviews/r0003'), APPROVAL('someone-else')));
    await assertFails(updateDoc(doc(ctx.reviewer(env), 'apps/acme--rev/reviews/r0003'), APPROVAL('rev')));
    await assertFails(updateDoc(doc(member(), 'apps/acme--rev/reviews/r0003'), APPROVAL('member1')));
    await assertFails(updateDoc(doc(ctx.anon(env), 'apps/acme--rev/reviews/r0003'), APPROVAL('x')));
  });
  it('approval only on awaiting rounds and only once', async () => {
    await assertFails(updateDoc(doc(ctx.admin(env), 'apps/acme--rev/reviews/r0001'), APPROVAL('adm')));
    await assertSucceeds(updateDoc(doc(ctx.admin(env), 'apps/acme--rev/reviews/r0003'), APPROVAL('adm')));
    await assertFails(updateDoc(doc(ctx.admin(env), 'apps/acme--rev/reviews/r0003'), APPROVAL('adm')));
  });
  it('admin cannot change anything else of a round (status, results) nor extra approval keys', async () => {
    await assertFails(updateDoc(doc(ctx.admin(env), 'apps/acme--rev/reviews/r0003'), { status: 'queued' }));
    await assertFails(updateDoc(doc(ctx.admin(env), 'apps/acme--rev/reviews/r0003'), { overall: 100 }));
    await assertFails(updateDoc(doc(ctx.admin(env), 'apps/acme--rev/reviews/r0003'), { approval: { by: 'adm', at: serverTimestamp(), note: 'x' } }));
  });
  it('admin cannot touch the round counters on the app', () =>
    assertFails(updateDoc(doc(ctx.admin(env), 'apps/acme--rev'), { 'reviewRounds.used': 0 })));
});

describe('apps/{appId}/checks', () => {
  it('anon reads checks of published app only', async () => {
    await assertSucceeds(getDoc(doc(ctx.anon(env), 'apps/acme--pub/checks/c1')));
    await assertFails(getDoc(doc(ctx.anon(env), 'apps/acme--rev/checks/c2')));
  });
  it('member, admin, reviewer read checks of non-published app', async () => {
    await assertSucceeds(getDoc(doc(member(), 'apps/acme--rev/checks/c2')));
    await assertSucceeds(getDoc(doc(ctx.admin(env), 'apps/acme--rev/checks/c2')));
    await assertSucceeds(getDoc(doc(ctx.reviewer(env), 'apps/acme--rev/checks/c2')));
  });
  it('stranger cannot read non-published checks', () => assertFails(getDoc(doc(ctx.user(env, 'stranger'), 'apps/acme--rev/checks/c2'))));
  it('nobody writes (admin included)', async () => {
    for (const db of [ctx.anon(env), member(), ctx.reviewer(env), ctx.admin(env)]) {
      await assertFails(setDoc(doc(db, 'apps/acme--pub/checks/new'), { result: 'pass' }));
      await assertFails(updateDoc(doc(db, 'apps/acme--pub/checks/c1'), { result: 'fail' }));
    }
  });
});

describe('users', () => {
  it('owner reads and writes own doc', async () => {
    await assertSucceeds(getDoc(doc(ctx.user(env, 'u1'), 'users/u1')));
    await assertSucceeds(setDoc(doc(ctx.user(env, 'u2'), 'users/u2'), { displayName: 'U2', lang: 'en', createdAt: 1 }));
    await assertSucceeds(updateDoc(doc(ctx.user(env, 'u1'), 'users/u1'), { lang: 'en' }));
  });
  it('others and anon cannot read', async () => {
    await assertFails(getDoc(doc(ctx.user(env, 'u2'), 'users/u1')));
    await assertFails(getDoc(doc(ctx.anon(env), 'users/u1')));
  });
  it('others cannot write', () => assertFails(updateDoc(doc(ctx.user(env, 'u2'), 'users/u1'), { displayName: 'x' })));
  it('owner cannot write roles or unknown fields', async () => {
    await assertFails(setDoc(doc(ctx.user(env, 'u1'), 'users/u1'), { displayName: 'U1', admin: true }));
    await assertFails(updateDoc(doc(ctx.user(env, 'u1'), 'users/u1'), { role: 'admin' }));
  });
  it('owner cannot set invalid lang', () => assertFails(updateDoc(doc(ctx.user(env, 'u1'), 'users/u1'), { lang: 'fr' })));
  it('even admin cannot read others', () => assertFails(getDoc(doc(ctx.admin(env), 'users/u1'))));
});

describe('discoveryRuns', () => {
  it('admin reads', () => assertSucceeds(getDoc(doc(ctx.admin(env), 'discoveryRuns/r1'))));
  it('others cannot read', async () => {
    await assertFails(getDoc(doc(ctx.reviewer(env), 'discoveryRuns/r1')));
    await assertFails(getDoc(doc(ctx.user(env), 'discoveryRuns/r1')));
    await assertFails(getDoc(doc(ctx.anon(env), 'discoveryRuns/r1')));
  });
  it('nobody writes', async () => {
    await assertFails(setDoc(doc(ctx.admin(env), 'discoveryRuns/r2'), { found: 1 }));
    await assertFails(updateDoc(doc(ctx.admin(env), 'discoveryRuns/r1'), { found: 2 }));
  });
});

describe('default deny', () => {
  it('unknown collection is denied', async () => {
    await assertFails(getDoc(doc(ctx.admin(env), 'secrets/x')));
    await assertFails(setDoc(doc(ctx.admin(env), 'secrets/x'), { a: 1 }));
  });
});

describe('verifications and rateLimits (server only)', () => {
  beforeEach(async () => {
    await env.withSecurityRulesDisabled(async (c) => {
      const db = c.firestore();
      await setDoc(doc(db, 'verifications/web--example-com'), { origin: 'https://example.com', tokenHash: 'x' });
      await setDoc(doc(db, 'rateLimits/check_app:ip:abc'), { count: 1 });
    });
  });
  const targets = ['verifications/web--example-com', 'rateLimits/check_app:ip:abc'];
  for (const [label, get] of [['anon', () => ctx.anon(env)], ['user', () => ctx.user(env)], ['member', () => member()], ['reviewer', () => ctx.reviewer(env)], ['admin', () => ctx.admin(env)]]) {
    it(`${label} cannot read, create, update or delete`, async () => {
      for (const p of targets) {
        await assertFails(getDoc(doc(get(), p)));
        await assertFails(setDoc(doc(get(), p), { count: 0 }));
        await assertFails(updateDoc(doc(get(), p), { count: 0 }));
        await assertFails(deleteDoc(doc(get(), p)));
      }
      await assertFails(getDocs(collection(get(), 'verifications')));
      await assertFails(getDocs(collection(get(), 'rateLimits')));
    });
  }
  it('web apps and web orgs follow the same read rules as GitHub ones', async () => {
    await env.withSecurityRulesDisabled(async (c) => {
      await setDoc(doc(c.firestore(), 'apps/web--x-com--root'), { orgId: 'web--x-com', status: 'in_review', source: { type: 'web' }, listing: { name: 'W' } });
      await setDoc(doc(c.firestore(), 'orgs/web--x-com'), { type: 'web', name: 'x.com', plan: 'free', bonuses: [] });
    });
    await assertFails(getDoc(doc(ctx.anon(env), 'apps/web--x-com--root')));
    await assertSucceeds(getDoc(doc(ctx.reviewer(env), 'apps/web--x-com--root')));
    await assertSucceeds(getDoc(doc(ctx.anon(env), 'orgs/web--x-com')));
    await assertFails(updateDoc(doc(ctx.user(env), 'apps/web--x-com--root'), { status: 'published' }));
  });
});

#!/usr/bin/env node
// Job 0 (Firebase credentials, no model key): reads the app and the round, marks the round "running"
// and writes the context file the review job needs. Usage: prepare.mjs --app-id X --round-id Y --out dir
import { parseArgs } from 'node:util';
import { writeFileSync, mkdirSync, appendFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { REVIEW_MODEL } from './model.js';

/** Returns the context object ({ skip: reason } when the round must not run). */
export async function prepareRound({ db, appId, roundId, now = new Date() }) {
  const ref = db.doc(`apps/${appId}/reviews/${roundId}`);
  const [appSnap, roundSnap] = await Promise.all([db.doc(`apps/${appId}`).get(), ref.get()]);
  if (!appSnap.exists || !roundSnap.exists) return { skip: 'app or round not found' };
  const app = appSnap.data(); const round = roundSnap.data();
  if (round.status === 'awaiting_approval' && !round.approval) return { skip: 'round awaits admin approval' };
  if (!['queued', 'awaiting_approval', 'running'].includes(round.status)) return { skip: `round is already ${round.status}` };
  const last = await db.collection(`apps/${appId}/checks`).orderBy('finishedAt', 'desc').limit(1).get();
  const check = last.empty ? null : last.docs[0].data();
  await ref.update({ status: 'running', startedAt: now, model: REVIEW_MODEL });
  const rr = app.reviewRounds?.latest;
  if (rr?.id === roundId) await db.doc(`apps/${appId}`).update({ 'reviewRounds.latest.status': 'running' });
  return {
    skip: null, appId, roundId, url: app.url, appVersion: round.appVersion ?? app.release?.tag ?? '',
    listing: app.listing ?? {},
    automated: check ? { score: check.score, result: check.result, findings: (check.findings ?? []).map((f) => ({ id: f.id, level: f.level })) } : null,
  };
}

async function main() {
  const { values } = parseArgs({ options: { 'app-id': { type: 'string' }, 'round-id': { type: 'string' }, out: { type: 'string' } } });
  const { createFirestoreStore } = await import('../discover/store.js');
  const { getFirestore } = await import('firebase-admin/firestore');
  await createFirestoreStore(); // initialises the Admin SDK (emulator or credentials)
  const ctx = await prepareRound({ db: getFirestore(), appId: values['app-id'], roundId: values['round-id'] });
  mkdirSync(values.out, { recursive: true });
  writeFileSync(path.join(values.out, 'context.json'), JSON.stringify(ctx));
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `skip=${ctx.skip ? 'true' : 'false'}\n`);
  console.log(ctx.skip ? `skip: ${ctx.skip}` : `prepared ${values['app-id']}/${values['round-id']}`);
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main().catch((e) => { console.error(e); process.exit(1); });

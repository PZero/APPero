#!/usr/bin/env node
// Job 2 CLI: publish-cli.mjs --app-id X --round-id Y --dir review-out   (Firebase credentials)
import { parseArgs } from 'node:util';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { publishRound } from './publish.js';

async function main() {
  const { values } = parseArgs({ options: { 'app-id': { type: 'string' }, 'round-id': { type: 'string' }, dir: { type: 'string' }, bucket: { type: 'string' } } });
  const { createFirestoreStore } = await import('../discover/store.js');
  const { getFirestore } = await import('firebase-admin/firestore');
  const { getStorage } = await import('firebase-admin/storage');
  const { getApp } = await import('firebase-admin/app');
  await createFirestoreStore();
  const projectId = getApp().options.projectId || process.env.GCLOUD_PROJECT;
  const bucketName = values.bucket || process.env.FIREBASE_STORAGE_BUCKET || `${projectId}.firebasestorage.app`;
  const r = await publishRound({
    db: getFirestore(), bucket: getStorage().bucket(bucketName), appId: values['app-id'], roundId: values['round-id'],
    resultPath: path.join(values.dir, 'result.json'), shotDir: values.dir, log: console.log,
  });
  console.log(JSON.stringify(r));
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main().catch((e) => { console.error(e); process.exit(1); });

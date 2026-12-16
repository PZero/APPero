#!/usr/bin/env node
// CLI used by the discovery workflow (Admin SDK + the workflow's own GITHUB_TOKEN): creates and starts the due rounds.
import { pathToFileURL } from 'node:url';
import { enqueueRounds } from './enqueue.js';
import { dispatchWorkflow } from '../../firebase/functions/src/dispatch.js';

async function main() {
  const { createFirestoreStore } = await import('../discover/store.js');
  const { getFirestore } = await import('firebase-admin/firestore');
  await createFirestoreStore();
  const token = process.env.GITHUB_TOKEN;
  const repo = process.env.GITHUB_REPOSITORY || undefined;
  const dispatch = token ? (workflow, inputs) => dispatchWorkflow({ token, workflow, inputs, repo, ref: process.env.GITHUB_REF_NAME || 'main' }) : null;
  console.log(JSON.stringify(await enqueueRounds({ db: getFirestore(), dispatch, log: console.log })));
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main().catch((e) => { console.error(e); process.exit(1); });

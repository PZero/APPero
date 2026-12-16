// Cloud Functions entry point (firebase-functions v2, europe-west1, Node 22).
import { onRequest } from 'firebase-functions/v2/https';
import { onSchedule } from 'firebase-functions/v2/scheduler';
import { onMessagePublished } from 'firebase-functions/v2/pubsub';
import { defineSecret } from 'firebase-functions/params';
import * as logger from 'firebase-functions/logger';
import { initializeApp, getApps } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { GoogleAuth } from 'google-auth-library';
import { handleMcp } from './mcp.js';
import { createStore } from './store.js';
import { createSafeFetch } from './ssrf.js';
import { dispatchWorkflow } from './dispatch.js';
import { recheckWebApps } from './nightly.js';
import { handleBudgetMessage } from './budget.js';

const REGION = 'europe-west1';
const GITHUB_DISPATCH_TOKEN = defineSecret('GITHUB_DISPATCH_TOKEN');
const limits = { region: REGION, minInstances: 0, maxInstances: 2, memory: '256MiB', timeoutSeconds: 60 };

if (!getApps().length) initializeApp();
let db;
const getDb = () => {
  if (!db) { db = getFirestore(); db.settings({ ignoreUndefinedProperties: true }); }
  return db;
};

export const mcp = onRequest({ ...limits, cors: true, invoker: 'public' }, async (req, res) => {
  await handleMcp(req, res, { store: createStore(getDb()), fetchFn: createSafeFetch() });
});

// The store's clock: GitHub Actions' own schedule never fires on this repository.
// pages.yml only rebuilds when the public data changed (only_if_changed).
export const clock = onSchedule({ ...limits, schedule: 'every 30 minutes', timeZone: 'Europe/Rome', secrets: [GITHUB_DISPATCH_TOKEN], retryCount: 0 }, async () => {
  await dispatchWorkflow({ token: GITHUB_DISPATCH_TOKEN.value(), workflow: 'pages.yml', inputs: { only_if_changed: 'true' } });
  logger.info('pages.yml dispatched');
});

export const nightly = onSchedule({ ...limits, timeoutSeconds: 540, memory: '512MiB', schedule: '18 2 * * *', timeZone: 'Europe/Rome', secrets: [GITHUB_DISPATCH_TOKEN], retryCount: 0 }, async () => {
  const token = GITHUB_DISPATCH_TOKEN.value();
  try { await dispatchWorkflow({ token, workflow: 'discover.yml' }); logger.info('discover.yml dispatched'); }
  catch (e) { logger.error(`discover.yml dispatch failed: ${e.message}`); }
  const summary = await recheckWebApps({ store: createStore(getDb()), fetchFn: createSafeFetch(), log: logger });
  logger.info('web apps re-checked', summary);
});

export const budgetGuard = onMessagePublished({ topic: 'budget-alerts', region: REGION, minInstances: 0, maxInstances: 1, memory: '256MiB', timeoutSeconds: 60 }, async (event) => {
  const message = event.data.message.json;
  const auth = new GoogleAuth({ scopes: ['https://www.googleapis.com/auth/cloud-billing'] });
  const client = await auth.getClient();
  const projectId = process.env.GCLOUD_PROJECT || (await auth.getProjectId());
  await handleBudgetMessage(message, { projectId, request: (o) => client.request(o), log: logger });
});

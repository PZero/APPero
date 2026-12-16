// Creates rounds for apps that need one and starts the ai-review workflow. Used by submit_app (Cloud Function),
// by the nightly discovery workflow and by the store's nightly job (retries rounds whose dispatch got lost).
import { requestRound } from '../lib/reviewRounds.js';

export const REVIEW_WORKFLOW = 'ai-review.yml';
const REDISPATCH_AFTER_MS = 2 * 3600_000;

/** Starts the workflow for a queued round and remembers it did. `dispatch(workflow, inputs)` is injected. */
export async function dispatchRound({ db, dispatch, appId, roundId, now = new Date() }) {
  if (!dispatch) return { dispatched: false, reason: 'no dispatcher' };
  try {
    await dispatch(REVIEW_WORKFLOW, { appId, roundId });
    await db.doc(`apps/${appId}/reviews/${roundId}`).update({ dispatchedAt: now });
    return { dispatched: true };
  } catch (e) {
    return { dispatched: false, reason: String(e?.message ?? e).slice(0, 200) };
  }
}

/** Requests the next round of one app and dispatches it when it may run now. */
export async function requestAndDispatch({ db, dispatch, appId, trigger, changed, now = new Date() }) {
  const r = await requestRound(db, appId, { trigger, now, changed });
  if (r.created && r.status === 'queued') r.dispatch = await dispatchRound({ db, dispatch, appId, roundId: r.roundId, now });
  return r;
}

/** Sweep over the apps in review: new rounds for new versions, and a new dispatch for rounds stuck in "queued". */
export async function enqueueRounds({ db, dispatch, now = new Date(), log = () => {} }) {
  const out = { checked: 0, created: 0, awaiting: 0, redispatched: 0, errors: 0 };
  const apps = await db.collection('apps').where('status', '==', 'in_review').get();
  for (const doc of apps.docs) {
    out.checked += 1;
    try {
      const r = await requestAndDispatch({ db, dispatch, appId: doc.id, trigger: 'nightly', now });
      if (r.created) { out.created += 1; if (r.status === 'awaiting_approval') out.awaiting += 1; log(`${doc.id}: ${r.roundId} ${r.status}`); continue; }
      const latest = doc.data().reviewRounds?.latest;
      if (latest?.status === 'queued') {
        const rd = (await db.doc(`apps/${doc.id}/reviews/${latest.id}`).get()).data();
        const at = rd?.dispatchedAt?.toMillis ? rd.dispatchedAt.toMillis() : rd?.dispatchedAt ? new Date(rd.dispatchedAt).getTime() : 0;
        if (now.getTime() - at > REDISPATCH_AFTER_MS) { const d = await dispatchRound({ db, dispatch, appId: doc.id, roundId: latest.id, now }); if (d.dispatched) { out.redispatched += 1; log(`${doc.id}: ${latest.id} dispatched again`); } }
      }
    } catch (e) { out.errors += 1; log(`${doc.id}: ${e.message}`); }
  }
  return out;
}

// Firestore triggers of the AI review: admin approval of a round beyond the free ones, and the counter reset on publication.
import { setLatestStatus, resetRounds } from '../../../tools/lib/reviewRounds.js';
import { dispatchRound } from '../../../tools/review/enqueue.js';

/** apps/{appId}/reviews/{roundId} updated: an admin approved a round that was awaiting approval -> queue it and start it. */
export async function onRoundUpdated({ db, dispatch, appId, roundId, before, after, now = new Date() }) {
  const approvedNow = before?.status === 'awaiting_approval' && after?.status === 'awaiting_approval' && !before.approval && after.approval?.by && after.approval?.at;
  if (!approvedNow) return { handled: false };
  await db.doc(`apps/${appId}/reviews/${roundId}`).update({ status: 'queued' });
  await setLatestStatus(db, appId, roundId, 'queued');
  const d = await dispatchRound({ db, dispatch, appId, roundId, now });
  return { handled: true, dispatched: d.dispatched, reason: d.reason };
}

/** apps/{appId} updated: published for the first time in this cycle -> free rounds are available again. */
export async function onAppUpdated({ db, appId, before, after, now = new Date() }) {
  if (before?.status !== 'published' && after?.status === 'published') { await resetRounds(db, appId, now); return { reset: true }; }
  return { reset: false };
}

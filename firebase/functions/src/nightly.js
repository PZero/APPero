// Nightly job: re-check published and in-review web apps (version change -> re-check, unreachable -> flagged).
import { webIds } from './ids.js';
import { processWebApp } from './web.js';

export async function recheckWebApps({ store, fetchFn, now = () => new Date(), log = console }) {
  const apps = await store.listWebApps(['published', 'in_review']);
  const summary = { total: apps.length, unchanged: 0, rechecked: 0, errors: 0 };
  for (const app of apps) {
    const ids = webIds(app.source?.startUrl || app.url);
    if (!ids.ok || ids.appId !== app.id) { summary.errors += 1; log.warn?.(`recheck: skipping ${app.id}, URL no longer valid`); continue; }
    try {
      const r = await processWebApp({ store, ids, fetchFn, now, mode: 'recheck' });
      if (r.outcome === 'unchanged') summary.unchanged += 1; else summary.rechecked += 1;
      log.info?.(`recheck ${app.id}: ${r.outcome}${r.status ? ` -> ${r.status}` : ''}`);
    } catch (e) { summary.errors += 1; log.error?.(`recheck ${app.id} failed: ${e.message}`); }
  }
  return summary;
}

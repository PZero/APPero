// Remote MCP server (Streamable HTTP, stateless, JSON responses).
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import * as z from 'zod';
import { INSTRUCTIONS, guideMarkdown, categoryList, STORE_URL } from './guide.js';
import { webIds } from './ids.js';
import { enforce } from './ratelimit.js';
import { checkLiveUrl, processWebApp, getAppStatus, startVerification } from './web.js';
import { repoFromUrl, githubAppId, submitGithubRepo } from './githubRoute.js';
import { requestAndDispatch } from '../../../tools/review/enqueue.js';
import { freeLimitOf } from '../../../tools/lib/reviewRounds.js';

export const SERVER_INFO = { name: 'appero-store', version: '1.0.0' };
const url = z.string().min(8).max(2048).describe('Full https:// address of the app (the page users open, for example https://example.com/weather/)');

const json = (obj) => ({ content: [{ type: 'text', text: JSON.stringify(obj, null, 2) }] });
const fail = (message, extra = {}) => ({ isError: true, content: [{ type: 'text', text: JSON.stringify({ ok: false, error: message, ...extra }, null, 2) }] });

export function clientIp(req) {
  const h = req.headers ?? {};
  if (h['fastly-client-ip']) return String(h['fastly-client-ip']);
  const xff = String(h['x-forwarded-for'] || '').split(',').map((s) => s.trim()).filter(Boolean);
  if (xff.length >= 2) return xff[xff.length - 2]; // [..., client, proxy added by the platform]
  return xff[0] || req.ip || req.socket?.remoteAddress || 'unknown';
}

/** What the developer (and the AI) should do next, given the status of an app. */
export function nextStepFor(status, data) {
  switch (status) {
    case 'rejected': return data.reviewDecision === 'rejected' ? 'A reviewer rejected this version. Read the public note, fix the app, change "version" in the well-known file and call submit_app again.' : 'The automatic checks failed. Fix the blocking findings of lastCheck, redeploy and call submit_app again.';
    case 'in_review': return data.reviewRounds?.awaitingApproval ? 'The next AI review round needs our approval (rounds after the free ones). We approve as soon as possible; nothing to do, call get_status again later.' : 'The AI review runs by itself, then the app waits for the human review. Nothing to do; call get_status again later and read reportUrl for the detailed report.';
    case 'published': return data.pendingRelease ? `The new version ${data.pendingRelease.tag} failed the checks: the approved version stays online. Fix the findings and call submit_app again.` : 'The app is live in the store.';
    case 'checking': return 'Checks are running. Call get_status again in a minute.';
    case 'suspended': case 'removed': return 'The app is not in the store. Contact the APPerò team.';
    default: return 'Call check_app, then submit_app.';
  }
}

const OUTCOME_MESSAGES = {
  not_found: 'The GitHub repository was not found or is private.',
  no_topic: 'Add the topic "appero-pwa" to the repository (Settings, About), then call submit_app again.',
  no_appero_json: 'The repository has no appero.json at its root. Add it (see get_guide), then call submit_app again.',
  no_release: 'Create a GitHub Release (for example v1.0.0), then call submit_app again.',
};

export function createMcpServer(deps, { ip = 'unknown' } = {}) {
  const { store, fetchFn, githubFetch, now = () => new Date(), githubToken, dispatchReview } = deps;
  const db = store.db;
  const server = new McpServer(SERVER_INFO, { instructions: INSTRUCTIONS });
  const limited = async (tool, extra) => enforce(db, tool, { ip, ...extra }, now().getTime());

  /** Starts the next AI review round when the app is waiting for review (free rounds run now, later ones wait for approval). */
  async function startReview(appId, changed) {
    const app = await store.getApp(appId);
    if (!app || app.status !== 'in_review') return undefined;
    const trigger = (app.reviewRounds?.total ?? 0) > 0 ? 'resubmit' : 'submit';
    try {
      const cfg = await store.getConfig();
      const r = await requestAndDispatch({ db, dispatch: dispatchReview, appId, trigger, changed, now: now() });
      return reviewNote(r, freeLimitOf(cfg));
    } catch (e) { return { started: false, message: `The AI review could not be scheduled now (${String(e.message).slice(0, 80)}); it will be picked up by the nightly run.` }; }
  }

  server.registerResource('guide', 'appero://guide', { title: 'How to propose an app to APPerò', description: 'Requirements and step by step procedure', mimeType: 'text/markdown' },
    async (uri) => ({ contents: [{ uri: uri.href, mimeType: 'text/markdown', text: guideMarkdown() }] }));

  server.registerPrompt('submit_to_appero', {
    title: 'Propose this app to APPerò',
    description: 'Prepares, checks and submits the current project to the APPerò store.',
    argsSchema: { url: z.string().optional().describe('Public https address of the app, if already deployed') },
  }, ({ url: appUrl }) => ({
    messages: [{ role: 'user', content: { type: 'text', text: `Propose this app to the APPerò store${appUrl ? ` (${appUrl})` : ''}. Call get_guide, inspect the project, make it an installable PWA on its own https origin if it is not, run check_app until there are no blocking findings, then start_verification, publish the well-known file, and after asking me, submit_app. Speak to me in my language and never ask me for secrets.` } }],
  }));

  server.registerTool('get_guide', {
    title: 'Read the APPerò guide',
    description: 'Returns the requirements, the step by step procedure for both entrances (GitHub and web), the appero.json schema and the category ids. Call this first.',
    inputSchema: {},
    annotations: { readOnlyHint: true, openWorldHint: false },
  }, async () => ({ content: [{ type: 'text', text: guideMarkdown() }] }));

  server.registerTool('list_categories', {
    title: 'List store categories',
    description: 'Lists the fixed store categories (id, Italian and English names). Use the id in the "category" field of appero.json.',
    inputSchema: {},
    annotations: { readOnlyHint: true, openWorldHint: false },
  }, async () => json({ categories: categoryList() }));

  server.registerTool('check_app', {
    title: 'Run the store checks on a live app',
    description: 'Runs the store\'s automated quality checks (reachability, manifest and installability, service worker, listing) on a public https URL and returns the score, the result per area and concrete fixes. Writes nothing. Repeat after each fix until there are no blocking findings.',
    inputSchema: { url },
    annotations: { readOnlyHint: true, openWorldHint: true },
  }, async ({ url: u }) => {
    const ids = webIds(u);
    if (!ids.ok) return fail(ids.error);
    const rl = await limited('check_app');
    if (rl) return fail(rl);
    return json(await checkLiveUrl(u, { fetchFn }));
  });

  server.registerTool('start_verification', {
    title: 'Start the ownership verification (web entrance)',
    description: 'Returns the exact content of the file to publish at <origin>/.well-known/appero.json to prove the developer owns the site, plus the listing fields still to complete. Safe to call again: the same token is returned until it expires (14 days). Not needed for the GitHub entrance.',
    inputSchema: { url },
    annotations: { readOnlyHint: false, idempotentHint: true, openWorldHint: false },
  }, async ({ url: u }) => {
    const gh = repoFromUrl(u);
    if (gh?.via === 'github') return json({ ok: true, entrance: 'github', message: 'GitHub repositories need no verification. Put appero.json at the repository root, add the topic appero-pwa, create a Release, then call submit_app. See get_guide.' });
    const ids = webIds(u);
    if (!ids.ok) return fail(ids.error);
    const rl = await limited('start_verification');
    if (rl) return fail(rl);
    const v = await startVerification(db, { siteKey: ids.siteKey, origin: ids.origin, now: now().getTime() });
    return json({
      ok: true, entrance: 'web',
      publishAt: `${ids.origin}/.well-known/appero.json`,
      alreadyVerified: v.verified, expiresAt: new Date(v.expiresAt).toISOString(),
      file: {
        url: ids.url, category: '<one id from list_categories>',
        subtitle: { it: '<max 30 characters>', en: '<max 30 characters>' },
        description: { it: 'store/description.it.md', en: 'store/description.en.md' },
        languages: ['it', 'en'], privacyPolicy: `${ids.origin}/privacy.html`,
        version: '1.0.0', verification: v.token,
      },
      todo: [
        'Replace every <placeholder> with real values (ask the developer for the category choice, subtitles and privacy policy URL).',
        `Create the two Markdown descriptions (300 to 2000 characters each) at the paths above, relative to ${ids.url}.`,
        `Deploy so that ${ids.origin}/.well-known/appero.json is public, then call check_app and submit_app.`,
      ],
    });
  });

  server.registerTool('submit_app', {
    title: 'Submit the app to the store',
    description: 'Submits (or re-checks) the app. For https sites it reads /.well-known/appero.json, verifies the ownership token, validates the listing, runs the checks and creates or updates the store entry (in_review if it passes, rejected with a report if not). For a github.com repository (or a *.github.io site backed by a repository with appero.json) it runs the GitHub discovery for that repository. Idempotent: call again after fixing the findings. Ask the developer before calling it.',
    inputSchema: { url },
    annotations: { readOnlyHint: false, idempotentHint: true, openWorldHint: true },
  }, async ({ url: u }) => {
    const gh = repoFromUrl(u);
    const ids = gh?.via === 'github' ? null : webIds(u);
    if (!gh && !ids.ok) return fail(ids.error);
    const rl = await limited('submit_app', { siteKey: ids?.siteKey ?? `github--${gh.owner}--${gh.repo}`.toLowerCase() });
    if (rl) return fail(rl);

    if (gh) {
      let res;
      try { res = await submitGithubRepo({ store, repo: gh, fetchFn, githubFetch, token: githubToken }); } catch (e) { return fail(`GitHub is not reachable right now (${e.message}). Try again later.`); }
      if (res.outcome === 'processed') {
        const st = await getAppStatus(store, res.appId);
        const review = await startReview(res.appId, undefined);
        return json({ ok: true, entrance: 'github', appId: res.appId, review, note: res.skipped ? `Nothing to do: ${res.skipped}.` : undefined, errors: res.errors?.length ? res.errors : undefined, status: st, next: st ? nextStepFor(st.status, st) : 'The app was not stored: see errors.' });
      }
      if (gh.via === 'github' || !ids?.ok) return fail(OUTCOME_MESSAGES[res.outcome] || 'Cannot submit this repository.', { entrance: 'github', outcome: res.outcome });
      // *.github.io without a qualifying repository: use the web entrance
    }
    const web = webIds(u);
    if (!web.ok) return fail(web.error);
    const r = await processWebApp({ store, ids: web, fetchFn, now, mode: 'submit' });
    const out = describeOutcome(r, web);
    if (r.outcome === 'checked') out.review = await startReview(r.appId, r.changed);
    return json(out);
  });

  server.registerTool('get_status', {
    title: 'Read the status of a submitted app',
    description: 'Returns the status (checking, rejected, in_review, published...), score, summary of the last check, the reviewer\'s public note (Italian and English), what to do next, and the store link once published. Anyone who knows the URL can read it.',
    inputSchema: { url },
    annotations: { readOnlyHint: true, openWorldHint: false },
  }, async ({ url: u }) => {
    const rl = await limited('get_status');
    if (rl) return fail(rl);
    const gh = repoFromUrl(u);
    const candidates = [];
    const web = webIds(u);
    if (gh?.via === 'github') candidates.push(githubAppId(gh));
    else {
      if (web.ok) candidates.push(web.appId);
      if (gh) candidates.push(githubAppId(gh));
    }
    if (!candidates.length) return fail(web.error || 'Unrecognised URL.');
    for (const appId of candidates) {
      const st = await getAppStatus(store, appId);
      if (st) {
        const storeLink = st.status === 'published' ? { it: `${STORE_URL}it/app/${st.slug}/`, en: `${STORE_URL}en/app/${st.slug}/` } : undefined;
        return json({ ok: true, found: true, ...st, storeLink, next: nextStepFor(st.status, st) });
      }
    }
    return json({ ok: true, found: false, next: 'This app has not been submitted yet. Call check_app, then (web entrance) start_verification and submit_app, or follow the GitHub entrance in get_guide.' });
  });

  return server;
}

/** Human-readable outcome of a round request, for the developer and their AI. */
export function reviewNote(r, freeLimit) {
  if (r.created) {
    return r.status === 'queued'
      ? { started: true, roundId: r.roundId, round: r.cycleNumber, freeLimit, message: `AI review round ${r.cycleNumber} of ${freeLimit} free rounds started. The report appears at reportUrl (see get_status) in a few minutes.` }
      : { started: false, roundId: r.roundId, round: r.cycleNumber, freeLimit, awaitingApproval: true, message: `The first ${freeLimit} review rounds are free and start immediately; this is round ${r.cycleNumber}, so it needs our approval. We approve it as soon as possible.` };
  }
  const why = { active: 'A review round is already running or waiting; no new round was created.', unchanged: 'Nothing changed since the last review round. Change "version" (or fix something) before submitting again, so no round is spent.', already_reviewed: 'This version was already reviewed.', not_in_review: 'The app is not waiting for review.' };
  return { started: false, roundId: r.roundId ?? undefined, message: why[r.reason] || 'No new review round.' };
}

function describeOutcome(r, ids) {
  switch (r.outcome) {
    case 'needs_verification':
      return { ok: false, outcome: r.outcome, message: `${ids.origin}/.well-known/appero.json ${r.reason === 'file-missing' ? 'was not found' : 'could not be loaded'} (${r.detail}). Call start_verification, publish the file it returns, deploy, then call submit_app again.` };
    case 'verification_failed': {
      const why = { 'no-verification': 'No verification was started for this site: call start_verification first.', expired: 'The verification token expired: call start_verification again and publish the new file.', 'missing-token': 'The well-known file has no "verification" field (or it is not valid JSON): add the token returned by start_verification.', 'wrong-token': 'The "verification" value does not match the token issued for this site: use exactly the one returned by start_verification.', 'origin-mismatch': 'This site was verified for a different origin: call start_verification again.' };
      return { ok: false, outcome: r.outcome, message: why[r.reason] || 'Verification failed.' };
    }
    case 'quota': return { ok: false, outcome: r.outcome, message: `This organisation already has ${r.used} active app(s); the free limit is ${r.allowed}. Ask the APPerò team for more room.` };
    case 'blocked': case 'needs_new_version': return { ok: false, outcome: r.outcome, message: r.message };
    case 'checked': {
      const st = { status: r.status, pendingRelease: r.pendingRelease };
      return { ok: true, outcome: r.outcome, appId: r.appId, status: r.status, created: r.created, changed: r.changed, check: r.check, next: r.status === 'rejected' ? nextStepFor('rejected', {}) : r.pendingRelease ? nextStepFor('published', st) : nextStepFor(r.status, st) };
    }
    default: return { ok: true, outcome: r.outcome };
  }
}

export async function handleMcp(req, res, deps) {
  if (req.method !== 'POST') {
    res.status(405).set('Allow', 'POST').json({ jsonrpc: '2.0', error: { code: -32000, message: 'Method not allowed: this MCP server is stateless, use POST.' }, id: null });
    return;
  }
  const server = createMcpServer(deps, { ip: clientIp(req) });
  const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
  res.on('close', () => { transport.close(); server.close(); });
  try {
    await server.connect(transport);
    await transport.handleRequest(req, res, req.body);
  } catch (e) {
    console.error('mcp error', e);
    if (!res.headersSent) res.status(500).json({ jsonrpc: '2.0', error: { code: -32603, message: 'Internal server error' }, id: null });
  }
}

// GitHub entrance through the MCP server: reuses the nightly discovery logic for ONE repository.
import { discover } from '../../../tools/discover/index.js';
import { createGithub, TOPIC } from '../../../tools/discover/github.js';
import { appIdOf } from '../../../tools/lib/appdoc.js';

/** github.com/owner/repo URL, or <owner>.github.io/<repo>/ (project page) -> { owner, repo } | null */
export function repoFromUrl(value) {
  let u;
  try { u = new URL(value); } catch { return null; }
  const parts = u.pathname.split('/').filter(Boolean);
  if (u.hostname === 'github.com' && parts.length >= 2) return { owner: parts[0], repo: parts[1].replace(/\.git$/, ''), via: 'github' };
  if (u.hostname.endsWith('.github.io') && u.hostname !== 'github.io') {
    const owner = u.hostname.slice(0, -'.github.io'.length);
    return { owner, repo: parts[0] || `${owner}.github.io`, via: 'pages' };
  }
  return null;
}

export const githubAppId = (r) => appIdOf(r.owner, r.repo);

/**
 * Submits one GitHub repository. Returns { outcome, ... }:
 *   not_found | no_topic | no_release | no_appero_json | processed
 * `viaPages` makes "no appero.json" a soft result so the caller can fall back to the web entrance.
 */
export async function submitGithubRepo({ store, repo, fetchFn, githubFetch = fetch, token }) {
  const github = createGithub({ fetchFn: githubFetch, token });
  const info = await github.getRepo(repo.owner, repo.repo);
  if (!info || info.private) return { outcome: 'not_found' };
  if (!(info.topics ?? []).includes(TOPIC)) return { outcome: 'no_topic', repo: info.full_name };
  const apperoText = await github.readFile(info.owner.login, info.name, info.default_branch || 'main', 'appero.json');
  if (apperoText == null) return { outcome: 'no_appero_json', repo: info.full_name };
  const { run, skipped } = await discover({ github, store, fetchFn, only: [info.full_name] });
  const appId = appIdOf(info.owner.login, info.name);
  const skip = skipped[0]?.reason;
  if (skip === 'no release yet') return { outcome: 'no_release', repo: info.full_name, appId };
  return { outcome: 'processed', repo: info.full_name, appId, skipped: skip ?? null, errors: run.errors };
}

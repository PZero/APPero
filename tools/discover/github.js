// Minimal GitHub client for discovery (search, releases, raw files).
import { USER_AGENT } from '../lib/http.js';

export const TOPIC = 'appero-pwa';

export function createGithub({ token = process.env.GITHUB_TOKEN, fetchFn = fetch, api = 'https://api.github.com', raw = 'https://raw.githubusercontent.com' } = {}) {
  const headers = { accept: 'application/vnd.github+json', 'x-github-api-version': '2022-11-28', 'user-agent': USER_AGENT };
  if (token) headers.authorization = `Bearer ${token}`;

  async function get(url) {
    const res = await fetchFn(url, { headers, signal: AbortSignal.timeout(20000) });
    if (res.status === 404) return null;
    if (res.status === 403 || res.status === 429) {
      throw new Error(`GitHub rate limit or access denied (${res.status}) for ${url}; remaining=${res.headers.get('x-ratelimit-remaining')}`);
    }
    if (!res.ok) throw new Error(`GitHub ${res.status} for ${url}`);
    return res.json();
  }

  return {
    authenticated: Boolean(token),
    /** All public, non-archived repos with the topic (GitHub search caps at 1000). */
    async searchRepos() {
      const out = [];
      for (let page = 1; page <= 10; page++) {
        const q = encodeURIComponent(`topic:${TOPIC} is:public archived:false`);
        const data = await get(`${api}/search/repositories?q=${q}&per_page=100&page=${page}&sort=updated`);
        const items = data?.items ?? [];
        out.push(...items);
        if (items.length < 100) break;
      }
      return out;
    },
    getRepo: (owner, repo) => get(`${api}/repos/${owner}/${repo}`),
    getUser: (login) => get(`${api}/users/${login}`),
    latestRelease: (owner, repo) => get(`${api}/repos/${owner}/${repo}/releases/latest`),
    /** Read a text file from a repo at `ref` through raw.githubusercontent.com (no API quota). */
    async readFile(owner, repo, ref, filePath) {
      const enc = (s) => s.split('/').map(encodeURIComponent).join('/');
      const res = await fetchFn(`${raw}/${owner}/${repo}/${enc(ref)}/${enc(filePath)}`, { headers: { 'user-agent': USER_AGENT }, signal: AbortSignal.timeout(20000) });
      if (res.status === 404) return null;
      if (!res.ok) throw new Error(`raw ${res.status} for ${owner}/${repo}/${filePath}`);
      return (await res.text()).slice(0, 200_000);
    },
  };
}

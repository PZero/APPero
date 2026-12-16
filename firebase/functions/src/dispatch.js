// Starts GitHub Actions workflows (the store's clock). The token comes from Secret Manager.
export const REPO = 'PZero/APPero';

export async function dispatchWorkflow({ token, workflow, ref = 'main', inputs, repo = REPO, fetchFn = fetch }) {
  if (!token) throw new Error('GITHUB_DISPATCH_TOKEN is empty');
  const res = await fetchFn(`https://api.github.com/repos/${repo}/actions/workflows/${workflow}/dispatches`, {
    method: 'POST',
    headers: { accept: 'application/vnd.github+json', authorization: `Bearer ${token}`, 'x-github-api-version': '2022-11-28', 'user-agent': 'APPeroClock/1.0', 'content-type': 'application/json' },
    body: JSON.stringify({ ref, ...(inputs ? { inputs } : {}) }),
    signal: AbortSignal.timeout(20_000),
  });
  if (res.status !== 204) throw new Error(`workflow_dispatch ${workflow} failed: HTTP ${res.status} ${(await res.text().catch(() => '')).slice(0, 200)}`);
  return true;
}

// Markdown report for humans (CLI output and GitHub job summary).

const ICON = { blocking: '[BLOCKING]', improve: '[IMPROVE]', tip: '[TIP]' };
const AREA_LABEL = { reachability: 'Reachability', installability: 'Installability', serviceWorker: 'Service worker', listing: 'Listing' };

export function renderReport(r, { title = 'APPerò quality report' } = {}) {
  const out = [];
  out.push(`# ${title}`, '');
  out.push(`**Result: ${r.result === 'pass' ? 'PASS' : 'FAIL'}** | score ${r.score}/100 | ${r.blocking} blocking | rules ${r.rulesVersion}`, '');
  out.push('| Area | Score |', '|---|---|');
  for (const [k, v] of Object.entries(r.areas)) out.push(`| ${AREA_LABEL[k] || k} | ${v.score} |`);
  out.push('');
  for (const level of ['blocking', 'improve', 'tip']) {
    const list = r.findings.filter((f) => f.level === level);
    if (!list.length) continue;
    out.push(`## ${level === 'blocking' ? 'Blocking issues' : level === 'improve' ? 'To improve' : 'Tips'} (${list.length})`, '');
    for (const f of list) {
      out.push(`### ${ICON[level]} ${f.title}`, '');
      out.push(`- **Why:** ${f.why}`);
      if (f.evidence) out.push(`- **Evidence:** ${f.evidence.includes('\n') ? '\n  ```\n  ' + f.evidence.split('\n').join('\n  ') + '\n  ```' : '`' + f.evidence + '`'}`);
      if (f.fix) out.push(`- **Fix:** ${f.fix}`);
      out.push(`- **More:** ${f.docsUrl}`, '');
    }
  }
  if (!r.findings.length) out.push('No findings. Well done.', '');
  return out.join('\n');
}

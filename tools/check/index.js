#!/usr/bin/env node
// Developer-facing CLI: run the APPerò basic checks on an app.
//   node tools/check/index.js [--repo-path .] [--url https://...] [--json] [--summary file.md] [--no-fail]
import { parseArgs } from 'node:util';
import { readFile, appendFile } from 'node:fs/promises';
import path from 'node:path';
import { runChecks } from '../lib/checks.js';
import { renderReport } from '../lib/report.js';

const { values } = parseArgs({
  options: {
    'repo-path': { type: 'string', default: '.' },
    url: { type: 'string', default: '' },
    json: { type: 'boolean', default: false },
    summary: { type: 'string', default: '' },
    'no-fail': { type: 'boolean', default: false },
    help: { type: 'boolean', short: 'h', default: false },
  },
});

if (values.help) {
  console.log('Usage: node tools/check/index.js [--repo-path <dir>] [--url <https url>] [--json] [--summary <file>] [--no-fail]\n\n' +
    '  --repo-path  folder with appero.json and store/ files (default: .)\n' +
    '  --url        override the url from appero.json\n' +
    '  --json       print the raw result as JSON instead of the report\n' +
    '  --summary    also append the report to this file (use $GITHUB_STEP_SUMMARY)\n' +
    '  --no-fail    always exit 0, even with blocking issues');
  process.exit(0);
}

const root = path.resolve(values['repo-path']);
const readRepoFile = async (rel) => {
  const full = path.resolve(root, rel);
  if (!full.startsWith(root + path.sep)) return null;
  try { return await readFile(full, 'utf8'); } catch { return null; }
};

const result = await runChecks({ apperoText: await readRepoFile('appero.json'), readRepoFile, url: values.url || undefined });
const { extracted, ...publicResult } = result;
const report = renderReport(result);
console.log(values.json ? JSON.stringify(publicResult, null, 2) : report);
if (values.summary) await appendFile(values.summary, report + '\n');
process.exit(result.result === 'fail' && !values['no-fail'] ? 1 : 0);

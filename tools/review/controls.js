// Builds the machine-readable control list (kit/review/controls.json) from docs/qualita/CHECKLIST.md.
// The document is the source of truth; `npm run review:controls -w tools` regenerates the JSON and a test
// fails when the two drift apart.
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { ROOT } from '../lib/paths.js';

export const CHECKLIST = path.join(ROOT, 'docs', 'qualita', 'CHECKLIST.md');
export const CONTROLS_JSON = path.join(ROOT, 'kit', 'review', 'controls.json');
// English strings, keyed by control id: { title, what? }. `what` is required for the controls the AI/human judge (kind != auto).
export const CONTROLS_EN = path.join(ROOT, 'kit', 'review', 'controls.en.json');

const ROW = /^\| ([A-Z]+(?:-[A-Z]+)?-\d+) \|(.*)\|\s*$/;
// Needs a physical device or a long real-world session: the AI cannot verify it from a headless browser.
const DEVICE = /iPhone|Android|VoiceOver|notifiche per 48|app installata|desktop|cronometra|copione di prompt|chiede o prova da altro dominio/i;

const stripMd = (s) => s.replace(/\\\|/g, '|').replace(/\s+/g, ' ').trim();

function severityOf(text) {
  if (/Bloccante/.test(text)) return 'blocking';
  if (/Da migliorare/.test(text)) return 'improve';
  if (/Consiglio/.test(text)) return 'tip';
  return 'measure';
}

/** 'auto' = no human step (not judged by the AI), 'ai' = judged by the AI reviewer, 'device' = needs a real device (always needs_human). */
export function reviewKind(id, how) {
  if (/^PRIV-CK-/.test(id)) return DEVICE.test(how) && !/Browser/.test(how) ? 'device' : 'ai'; // no automated cookie engine yet: the AI judges the captured evidence
  if (!/Revisore/.test(how)) return 'auto';
  return DEVICE.test(how) && !/Browser/.test(how) ? 'device' : 'ai';
}

export function parseChecklist(markdown) {
  const controls = [];
  let area = null;
  for (const line of markdown.split('\n')) {
    const h = line.match(/^### 2\.\d+ ([A-Z]+) · (.+)$/);
    if (h) { area = h[1]; continue; }
    const m = line.match(ROW);
    if (!m || !area) continue;
    const cells = m[2].split(/(?<!\\)\|/).map(stripMd);
    if (cells.length < 5) continue;
    const [title, what, how, esito] = cells;
    controls.push({ id: m[1], area, title, what, how, severity: severityOf(esito), severityText: esito, kind: reviewKind(m[1], how) });
  }
  return controls;
}

export function buildControls(markdown = readFileSync(CHECKLIST, 'utf8'), en = JSON.parse(readFileSync(CONTROLS_EN, 'utf8'))) {
  const controls = parseChecklist(markdown);
  for (const c of controls) {
    const e = en[c.id];
    if (!e?.title) throw new Error(`missing English title for ${c.id} in kit/review/controls.en.json`);
    c.titleEn = e.title;
    if (c.kind !== 'auto') {
      if (!e.what) throw new Error(`missing English rule text for ${c.id} in kit/review/controls.en.json`);
      c.whatEn = e.what;
    }
  }
  const ids = new Set();
  for (const c of controls) { if (ids.has(c.id)) throw new Error(`duplicate control id ${c.id}`); ids.add(c.id); }
  return { version: 1, source: 'docs/qualita/CHECKLIST.md', generatedBy: 'tools/review/controls.js', count: controls.length, controls };
}

export const loadControls = () => JSON.parse(readFileSync(CONTROLS_JSON, 'utf8'));

if (process.argv[1] && path.resolve(process.argv[1]) === new URL(import.meta.url).pathname) {
  const out = buildControls();
  writeFileSync(CONTROLS_JSON, `${JSON.stringify(out, null, 2)}\n`);
  const by = (k) => out.controls.filter((c) => c.kind === k).length;
  console.log(`wrote ${CONTROLS_JSON}: ${out.count} controls (ai ${by('ai')}, device ${by('device')}, auto ${by('auto')})`);
}

#!/usr/bin/env node
// AI review runner (job 1). No Firebase credentials here.
//   node tools/review/run.mjs capture --context ctx.json --out dir     browser only, no key needed
//   node tools/review/run.mjs judge   --out dir                         needs ANTHROPIC_API_KEY
//   node tools/review/run.mjs all     --context ctx.json --out dir [--mock mock.json]   both (local use, dry runs)
// Writes dir/capture.json, dir/*.jpg and dir/result.json (validated by publish.js in the other job).
import { parseArgs } from 'node:util';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { capture, inventoryOf } from './capture.js';
import { judge, createClient } from './judge.js';
import { loadControls } from './controls.js';
import { REVIEW_MODEL, MAX_ROUND_TOKENS } from './model.js';
import { NOT_CONFIGURED, validateResult } from './schema.js';
import { unsafeUrlReason } from '../lib/http.js';

const writeJson = (file, obj) => writeFileSync(file, JSON.stringify(obj, null, 2));
const readJson = (file) => JSON.parse(readFileSync(file, 'utf8'));

export const failedResult = (failReason, refund = true) => ({ schemaVersion: 1, ok: false, failReason, refund });

export async function runCapture({ contextFile, out, log = console.log, ...opts }) {
  mkdirSync(out, { recursive: true });
  const context = readJson(contextFile);
  const bad = unsafeUrlReason(context.url);
  if (bad) { writeJson(path.join(out, 'result.json'), failedResult(`indirizzo non ammesso (${bad})`, false)); return { ok: false }; }
  try {
    const captured = await capture(context.url, { outDir: out, log, ...opts });
    writeJson(path.join(out, 'capture.json'), { evidence: captured.evidence, screenshots: captured.screenshots, validRefs: [...captured.validRefs] });
    return { ok: true, screenshots: captured.screenshots.length };
  } catch (e) {
    log(`capture failed: ${e.message}`);
    writeJson(path.join(out, 'result.json'), failedResult('errore tecnico del revisore AI: il browser non è riuscito ad aprire l\'app'));
    return { ok: false };
  }
}

export async function runJudge({ contextFile, out, client, log = console.log, maxTokens = MAX_ROUND_TOKENS }) {
  const resultFile = path.join(out, 'result.json');
  const context = readJson(contextFile);
  let cap;
  try { cap = readJson(path.join(out, 'capture.json')); } catch { return { ok: false }; } // capture already wrote the failure
  if (!client && !process.env.ANTHROPIC_API_KEY) { writeJson(resultFile, failedResult(NOT_CONFIGURED)); return { ok: false, reason: NOT_CONFIGURED }; }
  try {
    const c = client ?? (await createClient());
    const captured = { evidence: cap.evidence, screenshots: cap.screenshots, validRefs: new Set(cap.validRefs) };
    const j = await judge({ client: c, context, captured, screenshotDir: out, controls: loadControls().controls, maxTokens, log });
    const result = {
      schemaVersion: 1, ok: true, model: REVIEW_MODEL, appVersion: context.appVersion,
      injectionSuspected: j.injectionSuspected, usage: j.usage,
      results: j.results, areaScores: j.areaScores, overall: j.overall, counts: j.counts, summary: j.summary,
      screenshots: cap.screenshots, inventory: inventoryOf(cap.evidence),
      privateNotes: { ...j.privateNotes, capture: { notes: cap.evidence.notes, load: cap.evidence.load } },
    };
    const v = validateResult(result);
    if (!v.ok) { log(`own result invalid: ${v.errors.slice(0, 5).join('; ')}`); writeJson(resultFile, failedResult('errore tecnico del revisore AI: risultato non valido')); return { ok: false }; }
    writeJson(resultFile, result);
    return { ok: true, overall: j.overall, usage: j.usage };
  } catch (e) {
    const auth = e?.status === 401 || e?.status === 403;
    log(`judge failed: ${e?.status ?? ''} ${e?.message}`);
    writeJson(resultFile, failedResult(auth ? NOT_CONFIGURED : 'errore tecnico del revisore AI: il modello non ha risposto'));
    return { ok: false };
  }
}

async function main() {
  const { positionals, values } = parseArgs({ allowPositionals: true, options: { context: { type: 'string' }, out: { type: 'string' }, mock: { type: 'string' } } });
  const [cmd = 'all'] = positionals;
  if (!values.out) { console.error('--out is required'); process.exit(2); }
  const o = { contextFile: values.context, out: values.out };
  if (cmd === 'capture' || cmd === 'all') { const r = await runCapture(o); if (!r.ok && cmd === 'all') return; }
  if (cmd === 'judge' || cmd === 'all') {
    let client;
    if (values.mock) { const mock = readJson(values.mock); client = mockClient(mock); }
    console.log(JSON.stringify(await runJudge({ ...o, client })));
  }
}

/** Test double: answers every batch with `pass` for each id and a canned summary, or with the given per-id outcomes. */
export function mockClient({ outcomes = {}, injection = false, usage = { input_tokens: 21000, output_tokens: 3500, cache_read_input_tokens: 0, cache_creation_input_tokens: 0 } } = {}) {
  const calls = [];
  return {
    calls,
    messages: {
      stream(params) {
        calls.push(params);
        return {
          async finalMessage() {
            const fmt = params.output_config?.format?.schema;
            const ids = fmt?.properties?.results?.items?.properties?.id?.enum;
            const body = ids
              ? { injection_attempt: injection, results: ids.map((id) => ({ id, outcome: outcomes[id] ?? 'pass', confidence: 0.8, rationale_it: `Esito di prova per ${id}.`, rationale_en: `Mock outcome for ${id}.`, evidence: [{ type: 'screenshot', ref: '01-home-mobile.jpg', note: 'prima schermata' }] })) }
              : { summary_it: 'Sintesi di prova.', summary_en: 'Mock summary.' };
            return { stop_reason: 'end_turn', content: [{ type: 'text', text: JSON.stringify(body) }], usage };
          },
        };
      },
    },
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main().catch((e) => { console.error(e); process.exit(1); });

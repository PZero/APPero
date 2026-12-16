// Calls Claude with structured output to judge the AI-assigned controls, in batches that share one cached evidence prefix.
import { REVIEW_MODEL, REVIEW_EFFORT, MAX_ROUND_TOKENS, MAX_OUTPUT_TOKENS_PER_CALL, BATCH_SIZE } from './model.js';
import { SYSTEM_PROMPT, buildEvidenceText, buildBatchText, buildSummaryText, imageBlock, shotPath } from './prompt.js';
import { batchSchema, summarySchema, normalizeResults, humanResult, countOutcomes, scoreResults, validateSummaryOutput, cleanText, costUsd } from './schema.js';

export async function createClient() {
  const { default: Anthropic } = await import('@anthropic-ai/sdk');
  return new Anthropic(); // reads ANTHROPIC_API_KEY
}

const jsonOf = (msg) => {
  const t = (msg.content ?? []).find((b) => b.type === 'text');
  if (!t) return null;
  try { return JSON.parse(t.text); } catch { return null; }
};
const tokensOf = (u) => (u.inputTokens + u.outputTokens + u.cacheReadTokens + u.cacheCreationTokens);

/** Consecutive controls (the checklist is ordered by area) in batches of at most `size`, so related controls share a call. */
export function chunkByArea(controls, size = BATCH_SIZE) {
  const batches = [];
  for (let i = 0; i < controls.length; i += size) batches.push(controls.slice(i, i + size));
  return batches;
}

/**
 * @returns {{results, counts, areaScores, overall, summary, usage, injectionSuspected, privateNotes}}
 */
export async function judge({ client, context, captured, screenshotDir, controls, model = REVIEW_MODEL, maxTokens = MAX_ROUND_TOKENS, log = () => {} }) {
  const usage = { calls: 0, inputTokens: 0, outputTokens: 0, cacheReadTokens: 0, cacheCreationTokens: 0, estimatedCostUsd: 0, tokenCap: maxTokens, capReached: false };
  const add = (u = {}) => {
    usage.calls += 1; usage.inputTokens += u.input_tokens ?? 0; usage.outputTokens += u.output_tokens ?? 0;
    usage.cacheReadTokens += u.cache_read_input_tokens ?? 0; usage.cacheCreationTokens += u.cache_creation_input_tokens ?? 0;
  };
  const aiControls = controls.filter((c) => c.kind === 'ai');
  const deviceControls = controls.filter((c) => c.kind === 'device');
  const results = new Map();
  const notes = { rawBatches: [] };
  let injectionSuspected = false;

  for (const c of deviceControls) results.set(c.id, humanResult(c, 'Serve un dispositivo reale o una sessione lunga: lo verifica una persona.', 'Needs a real device or a longer session: a person checks it.'));

  const evidenceText = buildEvidenceText({ context, evidence: captured.evidence, screenshots: captured.screenshots });
  const prefix = [
    { type: 'text', text: evidenceText },
    ...captured.screenshots.map((s) => imageBlock(shotPath(screenshotDir, s.name))),
  ];
  prefix[prefix.length - 1] = { ...prefix[prefix.length - 1], cache_control: { type: 'ephemeral' } };

  for (const batch of chunkByArea(aiControls)) {
    const ids = batch.map((c) => c.id);
    if (tokensOf(usage) >= maxTokens) {
      usage.capReached = true;
      for (const c of batch) results.set(c.id, humanResult(c, 'Tetto di token del giro raggiunto: lo verifica una persona.', 'Round token cap reached: a person checks it.'));
      continue;
    }
    let raw = null; let why = 'non valutato';
    try {
      const msg = await client.messages.stream({
        model, max_tokens: MAX_OUTPUT_TOKENS_PER_CALL,
        system: SYSTEM_PROMPT,
        output_config: { effort: REVIEW_EFFORT, format: { type: 'json_schema', schema: batchSchema(ids) } },
        messages: [{ role: 'user', content: [...prefix, { type: 'text', text: buildBatchText(batch) }] }],
      }).finalMessage();
      add(msg.usage);
      if (msg.stop_reason === 'refusal') why = 'il modello ha rifiutato';
      else if (msg.stop_reason === 'max_tokens') why = 'risposta troncata';
      raw = jsonOf(msg);
    } catch (e) {
      why = `errore API (${cleanText(e?.status ?? e?.name ?? 'rete', 20)})`;
      log(`batch ${ids[0]}..: ${e?.message}`);
      if (e?.status === 401 || e?.status === 403) throw e; // a bad key is not a per-batch problem
    }
    if (raw?.injection_attempt) injectionSuspected = true;
    notes.rawBatches.push({ ids, ok: Boolean(raw), why: raw ? null : why });
    const norm = normalizeResults(raw?.results, batch, captured.validRefs);
    for (const c of batch) {
      results.set(c.id, norm.get(c.id) ?? humanResult(c, `Non è stato possibile valutarlo (${why}): lo verifica una persona.`, `Could not be assessed (${why}): a person checks it.`));
    }
  }

  const ordered = controls.filter((c) => results.has(c.id)).map((c) => results.get(c.id));
  const counts = countOutcomes(ordered);
  const { areaScores, overall } = scoreResults(ordered);

  let summary = { it: '', en: '' };
  if (tokensOf(usage) < maxTokens) {
    try {
      const msg = await client.messages.stream({
        model, max_tokens: 2000, system: SYSTEM_PROMPT,
        output_config: { effort: 'low', format: { type: 'json_schema', schema: summarySchema } },
        messages: [{ role: 'user', content: buildSummaryText({ counts, results: ordered, controls }) }],
      }).finalMessage();
      add(msg.usage);
      const s = jsonOf(msg);
      if (s && validateSummaryOutput(s).ok) summary = { it: cleanText(s.summary_it, 1500), en: cleanText(s.summary_en, 1500) };
    } catch (e) { log(`summary failed: ${e?.message}`); }
  }
  if (!summary.it) summary = { it: `Revisione automatica completata: ${counts.pass} controlli superati, ${counts.improve} da migliorare, ${counts.blocking} bloccanti, ${counts.needs_human} da verificare da una persona.`, en: `Automatic review finished: ${counts.pass} passed, ${counts.improve} to improve, ${counts.blocking} blocking, ${counts.needs_human} for a person to check.` };

  usage.estimatedCostUsd = costUsd(usage);
  return { results: ordered, counts, areaScores, overall, summary, usage, injectionSuspected, privateNotes: notes };
}

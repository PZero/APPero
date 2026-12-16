// The single place where the model and the cost limits of the AI reviewer are defined.
// Sonnet-class: the judgment is structured and evidence-based, so the cheaper model is enough and a round stays well below 1 USD.
export const REVIEW_MODEL = 'claude-sonnet-5-5';
export const REVIEW_EFFORT = 'medium';
/** Hard cap per round: input + cache reads + cache writes + output, summed over every call. When reached, the remaining controls become "needs_human". */
export const MAX_ROUND_TOKENS = 800_000;
export const MAX_OUTPUT_TOKENS_PER_CALL = 16_000;
export const BATCH_SIZE = 30;

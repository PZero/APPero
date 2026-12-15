// Findings and scoring. Format follows `checks` in docs/MODELLO-DATI.md.

export const DOCS = 'https://pzero.github.io/APPero/APPERO.md';
export const RULES_VERSION = '2027.1';
export const AREAS = ['reachability', 'installability', 'serviceWorker', 'listing'];
export const MIN_AREA_SCORE = 60;

const PENALTY = { blocking: 50, improve: 15, tip: 3 };

export function finding({ id, area, level, title, why, evidence = '', fix = '', docs = '' }) {
  if (!AREAS.includes(area)) throw new Error(`unknown area ${area}`);
  if (!PENALTY[level]) throw new Error(`unknown level ${level}`);
  return { id, area, level, title, why, evidence: String(evidence), fix, docsUrl: docs ? `${DOCS}${docs}` : DOCS };
}

/** Area scores (0-100), overall score and pass/fail from a list of findings. */
export function summarize(findings) {
  const areas = {};
  for (const a of AREAS) {
    const penalty = findings.filter((f) => f.area === a).reduce((s, f) => s + PENALTY[f.level], 0);
    areas[a] = { score: Math.max(0, 100 - penalty) };
  }
  const score = Math.round(AREAS.reduce((s, a) => s + areas[a].score, 0) / AREAS.length);
  const blocking = findings.filter((f) => f.level === 'blocking').length;
  const lowArea = AREAS.some((a) => areas[a].score < MIN_AREA_SCORE);
  return { result: blocking === 0 && !lowArea ? 'pass' : 'fail', score, blocking, areas };
}

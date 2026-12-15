/** Split release notes into { it?, en? } using `## IT` / `## EN` headings. Unlabelled notes apply to both. */
export function splitReleaseNotes(body) {
  const text = (body || '').replace(/\r\n/g, '\n').trim();
  if (!text) return {};
  const re = /^##[ \t]*(IT|EN)\b[^\n]*$/gim;
  const marks = [...text.matchAll(re)];
  if (marks.length === 0) return { it: text, en: text };
  const out = {};
  marks.forEach((m, i) => {
    const end = i + 1 < marks.length ? marks[i + 1].index : text.length;
    const section = text.slice(m.index + m[0].length, end).trim();
    if (section) out[m[1].toLowerCase()] = section;
  });
  return out;
}

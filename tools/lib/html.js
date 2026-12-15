// Tiny, dependency-free HTML scanner: enough for <link>, <meta> and <script> tags.

function attrs(source) {
  const out = {};
  for (const m of source.matchAll(/([a-zA-Z_:][-a-zA-Z0-9_:.]*)\s*(?:=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g)) {
    out[m[1].toLowerCase()] = m[2] ?? m[3] ?? m[4] ?? '';
  }
  return out;
}

export function parseHtml(html) {
  const text = html.replace(/<!--[\s\S]*?-->/g, '');
  const links = [...text.matchAll(/<link\b([^>]*)>/gi)].map((m) => attrs(m[1]));
  const metas = [...text.matchAll(/<meta\b([^>]*)>/gi)].map((m) => attrs(m[1]));
  const scripts = [...text.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)].map((m) => ({ ...attrs(m[1]), inline: m[2] }));
  const lang = (text.match(/<html\b[^>]*\blang\s*=\s*["']?([A-Za-z-]+)/i) || [])[1] || '';
  const title = ((text.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1] || '').trim();
  const relIncludes = (l, rel) => (l.rel || '').toLowerCase().split(/\s+/).includes(rel);
  return {
    lang, title, links, metas, scripts,
    manifestHref: links.find((l) => relIncludes(l, 'manifest'))?.href,
    hasAppleTouchIcon: links.some((l) => relIncludes(l, 'apple-touch-icon')),
    hasViewport: metas.some((m) => (m.name || '').toLowerCase() === 'viewport'),
  };
}

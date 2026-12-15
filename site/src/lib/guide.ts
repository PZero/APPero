// Renders the developer kit (docs/kit/APPERO.md, English source) to HTML at build time for
// /{lang}/developers/. The raw Markdown stays published at /APPero/APPERO.md for AI agents.
import { createMarkdownProcessor } from '@astrojs/markdown-remark';
import source from '../../../docs/kit/APPERO.md?raw';
import { icon } from './icons';

export interface GuideHeading { slug: string; text: string }
export interface Guide { html: string; toc: GuideHeading[]; prompt: string; pathB: string }

const LABELS = {
  it: { copy: 'Copia', table: 'Tabella', ext: '(si apre in una nuova scheda)' },
  en: { copy: 'Copy', table: 'Table', ext: '(opens in a new tab)' },
} as const;

let processed: Promise<{ html: string; headings: { depth: number; slug: string; text: string }[] }> | undefined;
const render = () =>
  (processed ??= createMarkdownProcessor({ syntaxHighlight: false, smartypants: false }).then(async (p) => {
    const r = await p.render(source);
    return { html: r.code, headings: r.metadata.headings };
  }));

export async function getGuide(lang: 'it' | 'en'): Promise<Guide> {
  const L = LABELS[lang];
  const { html: raw, headings } = await render();
  let tables = 0;
  let html = raw
    // The page has its own h1 and section h2: drop the document title, shift the rest down one level.
    .replace(/<h1[\s\S]*?<\/h1>\s*/, '')
    .replace(/<(\/?)h([2-5])/g, (_m, close, n) => `<${close}h${Number(n) + 1}`)
    // Code blocks: a labelled frame with a copy button (button shown only with JS).
    .replace(/<pre><code(?: class="language-([\w-]+)")?>([\s\S]*?)<\/code><\/pre>/g, (_m, langName = '', code) =>
      `<div class="code">${langName ? `<span class="code__lang" aria-hidden="true">${langName}</span>` : ''}` +
      `<button type="button" class="code__copy" data-copy lang="${lang}">${icon('copy', 16)}<span>${L.copy}</span></button>` +
      `<pre tabindex="0"><code>${code}</code></pre></div>`)
    // Wide tables scroll inside a focusable region on small screens.
    .replace(/<table>/g, () => `<div class="table-wrap" role="region" aria-label="${L.table} ${++tables}" tabindex="0"><table>`)
    .replace(/<\/table>/g, '</table></div>')
    // Checklist: decorative boxes instead of disabled inputs.
    .replace(/<input type="checkbox" disabled>\s*/g, '<span class="tick" aria-hidden="true"></span>')
    // External links open in a new tab, announced.
    // The raw kit (APPERO.md) is text for AI agents, not a page for people: show its address, don't link it.
    .replace(/<a href="(https?:\/\/[^"]+)">([\s\S]*?)<\/a>/g, (_m, href, text) => /\/APPERO\.md$/i.test(href)
      ? `<code>${text}</code>`
      : `<a href="${href}" target="_blank" rel="noopener">${text}<span class="visually-hidden"> ${L.ext}</span></a>`);

  const toc = headings.filter((h) => h.depth === 2).map((h) => ({ slug: h.slug, text: h.text.replace(/^\d+\.\s*/, '') }));
  const pathB = headings.find((h) => /path b/i.test(h.text))?.slug ?? 'guide';
  const prompt = source.match(/^>\s*(Follow https?:\/\/\S+APPERO\.md[^\n]*)$/m)?.[1]?.trim()
    ?? 'Follow https://pzero.github.io/APPero/APPERO.md and get this project ready for APPerò.';
  return { html, toc, prompt, pathB };
}

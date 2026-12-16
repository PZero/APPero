// The guide an AI assistant reads before helping a developer to propose an app to APPerò.
import schema from '../../../kit/schema/appero.v1.json' with { type: 'json' };
import categories from '../../../kit/categories.json' with { type: 'json' };

export const STORE_URL = 'https://pzero.github.io/APPero/';
export const CONNECTOR_URL = 'https://appero-store.web.app/mcp';

export const INSTRUCTIONS = `APPerò is a boutique store of Progressive Web Apps. You help a developer propose their app to it.
- Speak to the developer in THEIR language. Keep tool names, file names and JSON in English.
- Never ask the developer for passwords, tokens, API keys or private keys. Nothing the store needs is secret: the proof of ownership is a public file on their own site.
- Do not change or remove existing app features to pass a check: make small changes and list every file you touched.
- Ask the developer before anything that publishes (deploying a site, pushing, creating a release, calling submit_app).
Procedure: call get_guide first and follow it. In short: (1) make sure the app is an installable PWA on its own https origin; (2) check_app until there are no blocking findings; (3) start_verification and publish the returned file at /.well-known/appero.json (web entrance) OR use the GitHub entrance; (4) submit_app (the first two AI review rounds per app are free and start at once; from the third we approve them as soon as possible); (5) get_status, then fix what the checks or the reviewer ask and submit again.`;

const catLine = (c) => `${c.id} (${c.name.en} / ${c.name.it})`;
const topLevel = categories.categories.filter((c) => !c.parent);
const genres = categories.categories.filter((c) => c.parent === 'games').map((c) => c.id.replace(/^games-/, ''));

export function categoryList() {
  return categories.categories.map((c) => ({ id: c.id, parent: c.parent ?? null, name: c.name }));
}

export function guideMarkdown() {
  return `# How to propose an app to APPerò

APPerò lists only Progressive Web Apps that pass strict automatic checks and a human review. There are two entrances; the app must be an **installable PWA served from its own https origin** in both.

## 0. Is the app ready to be submitted?
Required:
- Public https address, port 443, a real domain (no IP, no localhost), no login to open the home page.
- Web app manifest linked from the home page: name, short_name, start_url, display standalone, theme/background colours, lang, icons 192 and 512 plus a 512 **maskable** icon, at least 2 phone screenshots (form_factor "narrow"); a desktop one ("wide") is recommended.
- A service worker with a fetch handler, registered from the home page, so the app works offline (real content or a useful offline page, never the browser error page). Prefer the build tool's PWA plugin (vite-plugin-pwa, Workbox).
- Viewport meta tag and an apple-touch-icon.
- A public privacy policy page, and two Markdown descriptions (Italian and English, 300 to 2000 characters each).

**A Claude artifact, or a page that lives on somebody else's domain (claude.ai, codepen, a shared drive...), cannot be submitted.** It has no origin of its own to install from. First turn it into a small PWA (index.html, manifest.webmanifest, sw.js, icons, offline page) and deploy it on a host the developer controls, for example Firebase Hosting (\`firebase deploy --only hosting\`), GitHub Pages, Netlify or Cloudflare Pages. Ask the developer which host they prefer. Then continue below. A starter project is at https://github.com/PZero/APPero-starter.

## 1. Check the live app
Call \`check_app({ url })\` with the app address. It returns a score, the result per area and concrete fixes. Fix every **blocking** finding, redeploy and check again. "improve" and "tip" findings raise the score and are worth doing. Nothing is stored by this tool.

## 2a. Web entrance (any https site, no GitHub needed)
1. Call \`start_verification({ url })\`. It returns the exact content of the file to publish at \`<origin>/.well-known/appero.json\` (the origin is the site root, for example https://example.com/.well-known/appero.json, even if the app lives in a sub-folder).
2. Complete the listing fields it asks for (see the schema below) and deploy the file. The \`verification\` token proves ownership and must stay in the file. The \`url\` must be the app address you will submit. Description files are paths relative to the app \`url\` (for example \`store/description.en.md\` next to the app home page).
3. Call \`check_app\` again: it now also checks the listing. Then ask the developer for confirmation and call \`submit_app({ url })\`.
4. Updates: change \`version\` in the file at every release. The store re-checks nightly and on \`submit_app\`.
One site hosts one app (the one in \`url\`).

## 2b. GitHub entrance
Public repository with: \`appero.json\` at the root (same schema, without \`verification\`), the topic \`appero-pwa\`, and a GitHub Release (notes may use \`## IT\` and \`## EN\` headings). The store finds the repository by itself every night; \`submit_app({ url: "https://github.com/owner/repo" })\` makes it immediate once the topic and a release exist. Full guide: ${STORE_URL}APPERO.md

## 3. The review rounds (free rules)
After a successful \`submit_app\` the app enters an **AI review round**: a real browser opens it (phone, desktop, offline, cookie banner) and an AI reviewer judges the checklist controls that need judgment, with evidence; then a person decides. **The first two review rounds of each app are free and start immediately; from the third, we approve them ourselves as soon as possible** (the status says "awaitingApproval"). The counter restarts after every publication, so updates get two free rounds again. A new round starts when the developer calls \`submit_app\` after changing \`version\`; calling it again with nothing changed spends no round. Tell the developer how many free rounds are left (\`get_status\`, field \`reviewRounds\`) and give them \`reportUrl\`, the detailed report with a chart per area, evidence and history. Fix the items marked "blocking" and "improve" before using another round.

## 4. After submitting
\`get_status({ url })\` returns status, score, the last check, the review rounds (used, free left, awaiting approval), the latest AI review summary, \`reportUrl\` and the reviewer's public note. Statuses: checking, rejected (automatic: read the findings, fix, submit again), in_review (waiting for a human), published (live in the store), suspended/removed. A reviewer rejection needs a new \`version\` before the next submission. A published app stays online if a later update fails the checks.

## appero.json
Fields: url (required, https app address), category (required), secondaryCategory, gameGenre (only with category games), subtitle {it, en} (required, max 30 characters each), description {it, en} (required, relative .md paths), languages (required, e.g. ["it","en"]), privacyPolicy (required, https), support (https), version (string, web entrance: change it at every release), verification (web entrance: the token from start_verification).

Categories: ${topLevel.map(catLine).join('; ')}.
Game genres (with category "games"): ${genres.join(', ')}.

JSON Schema (draft 2020-12):
\`\`\`json
${JSON.stringify(schema)}
\`\`\`

Example /.well-known/appero.json:
\`\`\`json
{
  "url": "https://example.com/weather/",
  "category": "weather",
  "subtitle": { "it": "Previsioni semplici e offline", "en": "Simple offline forecasts" },
  "description": { "it": "store/description.it.md", "en": "store/description.en.md" },
  "languages": ["it", "en"],
  "privacyPolicy": "https://example.com/weather/privacy.html",
  "version": "1.0.0",
  "verification": "appero-<token returned by start_verification>"
}
\`\`\`
`;
}

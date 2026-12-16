# APPERO.md: get your PWA into APPerò

> **Draft v0.1.** File names, the workflow address and the category list may still change before the store launches.

APPerò is a curated store of Progressive Web Apps. It **finds ready apps on its own**: there is no form to fill in and no account to create. This guide is all you need to make your project discoverable, whether you start from scratch or already have an app.

**Using an AI assistant?** Give it this one line:

> Follow https://pzero.github.io/APPero/APPERO.md and get this project ready for APPerò.

Everything below is written so that a person or an AI agent can follow it step by step.

There are **two entrances**. GitHub is not required.

| Entrance | Use it when | Where it is explained |
|---|---|---|
| **From your AI assistant** (web entrance) | Your app is an installable PWA on its own https domain, with or without GitHub | "The web entrance" below |
| **From GitHub** | Your project already lives in a public repository | Sections 1 to 8 |

---

## The web entrance: from your AI assistant, no GitHub

> **Coming soon.** The connector is being switched on. Until it is live, prepare the app and the file below; you can submit as soon as it opens.

1. **Add the APPerò connector once** to your assistant: `https://appero-store.web.app/mcp`. In Claude: Settings → Connectors → Add custom connector. ChatGPT, Cursor and other assistants that support remote MCP servers work the same way.
2. In the conversation about your app, say: **"Propose this app to APPerò"**. The assistant reads the store guide and does the rest: it checks the live app, tells you what to fix, and asks before anything that publishes.
3. It gives you a small file to publish at **`https://<your-domain>/.well-known/appero.json`** (the site root, even if the app lives in a sub-folder). It proves the site is yours: nothing in it is secret and the assistant never asks for passwords or keys.
4. The assistant submits the app. An AI reviewer examines it (the first two review rounds are free and start immediately; from the third we approve them as soon as possible), then a person decides and it is in the showcase. `get_status` gives the link to the detailed report.

The app must be an **installable PWA served from its own https origin**: a Claude artifact, or a page on somebody else's domain, cannot be submitted as is. Turn it into a PWA first (manifest, service worker, icons, offline page), deploy it on a host you control (Firebase Hosting, GitHub Pages, Netlify, Cloudflare Pages…), then propose it. Your assistant can do all of this with you.

`/.well-known/appero.json` uses the same fields as `appero.json` (section 6), plus two:

| Field | Meaning |
|---|---|
| `verification` | The token the assistant gets from the connector. It proves ownership: keep it in the file. |
| `version` | Your release number. Change it at every release: the store re-checks nightly and uses it as the version shown on the app page. |

```json
{
  "url": "https://example.com/weather/",
  "category": "weather",
  "subtitle": { "it": "Previsioni semplici e offline", "en": "Simple offline forecasts" },
  "description": { "it": "store/description.it.md", "en": "store/description.en.md" },
  "languages": ["it", "en"],
  "privacyPolicy": "https://example.com/weather/privacy.html",
  "version": "1.0.0",
  "verification": "appero-<token from the connector>"
}
```

One site hosts one app (the one in `url`). Description paths are relative to the app `url`.

> **AI agents:** use the connector tools (`get_guide`, `check_app`, `start_verification`, `submit_app`, `get_status`) and follow the guide the connector returns. Ask the developer before deploying, pushing or calling `submit_app`.

---

## 1. What "ready" means

A project is discoverable when its GitHub repository is **public** and has all of these:

| # | Element | Where |
|---|---|---|
| 1 | The app is **online over HTTPS**, with a web app manifest and a service worker | Your hosting (GitHub Pages works) |
| 2 | **`appero.json`**: what the store needs that the manifest doesn't say | Repository root |
| 3 | **`appero.yml`**: runs the APPerò quality engine on every push | `.github/workflows/appero.yml` |
| 4 | The **`appero-pwa` topic** | Repository settings |
| 5 | A **GitHub Release** | Releases page |

Every night the store looks for public repositories with the `appero-pwa` topic and an `appero.json`. When it finds a new release, it runs the quality checks and, if they pass, sends the app to human review.

---

## 2. Step 0: which case are you in?

Look at the project, then pick **one** path:

- **Path A, new project**: the repository is empty, or there is no web app yet.
- **Path B, existing project**: there is already a web app, even an unfinished one.

> **AI agents:** decide by inspecting the repository. If there is an `index.html` or a web framework (package.json with React, Vue, Svelte, Angular, Vite, Astro, Next…), take Path B. Otherwise take Path A. Tell the developer which path you chose and why.

---

## 3. Path A: new project

### A person, on GitHub
1. Open **`github.com/PZero/APPero-starter`** and click **Use this template** → **Create a new repository**. Keep it **public**.
2. In the new repository, edit `manifest.webmanifest` and `appero.json` with your app's name, texts and category.
3. Replace the icons in `icons/` with yours (same sizes).
4. **Settings → Pages**: publish from the `main` branch. Your app is live at `https://<user>.github.io/<repo>/`.
5. Continue from **step 5 of Path B** (check the report).

### An AI agent, or without the template
Create this minimal structure, then continue with Path B from step 1 to check every item:

```
index.html
manifest.webmanifest
sw.js
offline.html
icons/icon-192.png
icons/icon-512.png
icons/icon-maskable-512.png
appero.json
.github/workflows/appero.yml
store/description.it.md
store/description.en.md
privacy.html
```

Use the code in sections 6, 7 and 8 for the files that belong to APPerò. Keep the app itself small and working: the store checks that it **really works offline**, not just that a service worker exists.

---

## 4. Path B: existing project

Go through the list in order. For each item, **check first** and change only what is missing.

> **AI agents:** never remove or rewrite existing features to satisfy a check. Keep changes small, follow the project's existing style and build system, and list every file you changed at the end.

### Step 1. Hosting over HTTPS
- The app must be reachable at a stable public **HTTPS** URL, with no login needed to open the home page.
- If it isn't online yet, GitHub Pages is the simplest choice.

### Step 2. Web app manifest
The manifest must be linked from every page (`<link rel="manifest" href="...">`) and contain at least:

```json
{
  "name": "Weather Now",
  "short_name": "Weather",
  "start_url": "./",
  "scope": "./",
  "display": "standalone",
  "background_color": "#ffffff",
  "theme_color": "#6C5CFF",
  "lang": "it",
  "icons": [
    { "src": "icons/icon-192.png", "sizes": "192x192", "type": "image/png" },
    { "src": "icons/icon-512.png", "sizes": "512x512", "type": "image/png" },
    { "src": "icons/icon-maskable-512.png", "sizes": "512x512", "type": "image/png", "purpose": "maskable" }
  ],
  "screenshots": [
    { "src": "store/phone-1.png", "sizes": "1080x1920", "type": "image/png", "form_factor": "narrow" },
    { "src": "store/desktop-1.png", "sizes": "1920x1080", "type": "image/png", "form_factor": "wide" }
  ]
}
```

- **Name, icons and screenshots are read from here.** Don't repeat them in `appero.json`.
- At least 2 `narrow` screenshots (phone) are required. `wide` screenshots (desktop) are recommended.
- For iPhone, also add `<link rel="apple-touch-icon" href="icons/icon-192.png">`.

### Step 3. Service worker that works offline
- Register a service worker from the start page.
- With the network off and the page reloaded, the app must show **real content or a useful offline page**, never the browser's error page.
- If the project uses a build tool, prefer its PWA plugin (for example `vite-plugin-pwa` or Workbox) over a hand-written service worker.

### Step 4. Store files
1. Add **`appero.json`** at the root (section 6).
2. Add **`store/description.it.md`** and **`store/description.en.md`**: what the app does, for whom, and its main features (300–2000 characters each).
3. Make sure the app has a **privacy policy** page and put its URL in `appero.json`.
4. Add **`.github/workflows/appero.yml`** (section 7).

### Step 5. Check the report
Push your changes. On GitHub, open **Actions → APPerò Quality** and read the report. Every area has a score from 0 to 100 and a minimum to pass. Fix the **blocking** issues first, then the rest.

> **AI agents:** if you can read the workflow output, fix what it reports and push again. Otherwise ask the developer to paste the report.

### Step 6. Become discoverable
**Ask the developer before doing these two steps**: they make the app public to the store.

1. Add the topic: **Settings → About (⚙) → Topics → `appero-pwa`**, or:
   ```
   gh repo edit --add-topic appero-pwa
   ```
2. Create a release. Its notes become the "What's new" section on the store. To write them in both languages, use `## IT` and `## EN` headings (notes without headings are shown in both languages). The store reads `appero.json` and the description files as they are in the release:
   ```
   gh release create v1.0.0 --title "1.0.0" --notes $'## IT\nPrima versione su APPerò\n\n## EN\nFirst release on APPerò'
   ```

Done. The store finds the app within 24 hours.

---

## 5. What happens next

1. **Discovery**: within one night, the store finds the new release.
2. **Automatic checks**: the same engine as your workflow, run by the store.
3. **AI review round**: an AI reviewer opens the app in a real browser (phone and desktop, offline, cookie banner included), judges the judgment controls of the [checklist](https://github.com/PZero/APPero/blob/main/docs/qualita/CHECKLIST.md) and writes a detailed report with evidence. **The first two review rounds of each app are free and start by themselves.** From the third round on, we approve each round ourselves, as soon as possible. The counter starts again from zero every time the app is published, so updates get two free rounds too. A new round starts when you call `submit_app` with a new `version` (or when the nightly run sees a new release); submitting the same version again with nothing changed does not spend a round.
4. **Human review**: a person reads the report, tries the app and decides.
5. **In the showcase**: the app gets its own page in Italian and English, with its quality score visible to everyone.

To see the status of your apps, sign in to the store with your GitHub account.

**Updates:** every new release is checked and reviewed again. **Leaving the store:** remove the `appero-pwa` topic.

---

## 6. `appero.json`

```json
{
  "$schema": "https://pzero.github.io/APPero/schema/appero.v1.json",
  "url": "https://mario.github.io/weather/",
  "category": "weather",
  "secondaryCategory": "utilities",
  "subtitle": {
    "it": "Previsioni semplici e offline",
    "en": "Simple offline forecasts"
  },
  "description": {
    "it": "store/description.it.md",
    "en": "store/description.en.md"
  },
  "languages": ["it", "en"],
  "privacyPolicy": "https://mario.github.io/weather/privacy.html",
  "support": "https://github.com/mario/weather/issues"
}
```

| Field | Required | Notes |
|---|---|---|
| `url` | yes | Public HTTPS address of the app (a real domain, no IP addresses) |
| `category` | yes | One value from the list below |
| `secondaryCategory` | no | One value from the list below |
| `subtitle` | yes | Up to 30 characters, in Italian and English |
| `description` | yes | Relative paths to the Markdown files, in Italian and English (300 to 2000 characters each) |
| `languages` | yes | Languages the app itself supports |
| `privacyPolicy` | yes | Public HTTPS URL |
| `support` | no | Public HTTPS URL where users can ask for help |
| `gameGenre` | no | Only with `category: "games"` |

**Categories:** `books`, `business`, `developer-tools`, `education`, `entertainment`, `finance`, `food-drink`, `games`, `graphics-design`, `health-fitness`, `kids`, `lifestyle`, `magazines-newspapers`, `medical`, `music`, `navigation`, `news`, `photo-video`, `productivity`, `reference`, `shopping`, `social-networking`, `sports`, `travel`, `utilities`, `weather`.

**Game subcategories** (with `category: "games"`, add `"gameGenre"`): `action`, `adventure`, `arcade`, `board`, `card`, `casual`, `educational`, `family`, `music`, `puzzle`, `racing`, `role-playing`, `simulation`, `sports`, `strategy`, `trivia`, `word`.

---

## 7. `.github/workflows/appero.yml`

```yaml
name: APPerò Quality

on:
  push:
    branches: [main]
  release:
    types: [published]
  workflow_dispatch:

jobs:
  quality:
    uses: PZero/APPero/.github/workflows/quality.yml@v1
```

The workflow uses the public, open source quality engine from the APPerò repository. It reads your public app and your repository, never your secrets, and needs no tokens.

Optional inputs, if your project is not in the standard shape:

```yaml
    with:
      url: https://mario.github.io/weather/   # default: the "url" in appero.json
      path: app                                # folder that contains appero.json (default: .)
      fail-on-blocking: false                  # default true: the job fails when there are blocking issues
```

---

## 8. Checklist

- [ ] Public repository
- [ ] App online over HTTPS
- [ ] Manifest with name, icons (including a 512 px maskable one) and at least 2 phone screenshots
- [ ] Service worker, app works offline
- [ ] `appero.json` filled in
- [ ] `store/description.it.md` and `store/description.en.md`
- [ ] Privacy policy online
- [ ] `.github/workflows/appero.yml` and a report with no blocking issues
- [ ] Topic `appero-pwa` *(ask the developer first)*
- [ ] A GitHub Release *(ask the developer first)*

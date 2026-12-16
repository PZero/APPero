// Phase 0 basic checks: reachability, appero.json, manifest, service worker.
// The full quality engine arrives in Phase 1. Everything network-related goes
// through `fetchFn` so the same code runs in tests, the developer workflow and discovery.

import { finding, summarize, RULES_VERSION } from './findings.js';
import { fetchChain, unsafeUrlReason } from './http.js';
import { parseHtml } from './html.js';
import { validateAppero } from './schema.js';

const MD_MIN = 300;
const MD_MAX = 2000;
const SLOW_MS = 3000;
const TIP_SLOW_MS = 1500;

const sizesOf = (icon) => String(icon?.sizes || '').toLowerCase().split(/\s+/).filter(Boolean);
const hasSize = (icon, n) => sizesOf(icon).includes(`${n}x${n}`);
const isMaskable = (icon) => String(icon?.purpose || '').split(/\s+/).includes('maskable');
const sizeOf = (s) => { const m = String(s || '').match(/^(\d+)x(\d+)$/i); return m ? { width: +m[1], height: +m[2] } : { width: 0, height: 0 }; };
const resolve = (href, base) => { try { return new URL(href, base).href; } catch { return null; } };

/**
 * @param {object} input
 * @param {string|null} input.apperoText   raw content of appero.json (null = missing)
 * @param {(path:string)=>Promise<string|null>} input.readRepoFile  reads a file of the repository
 * @param {string} [input.url]             overrides the url in appero.json
 * @param {Function} [input.fetchFn]
 * @param {()=>number} [input.clock]
 * @param {number} [input.maxRedirects]    redirect limit per request (default 5)
 */
export async function runChecks({ apperoText, readRepoFile, url, fetchFn = fetch, clock = () => performance.now(), maxRedirects }) {
  const findings = [];
  const add = (f) => findings.push(finding(f));
  const net = { fetchFn, clock, ...(maxRedirects != null ? { maxRedirects } : {}) };
  const extracted = { appero: null, descriptions: {}, manifest: null, manifestUrl: null, finalUrl: null, timeMs: null };

  // ---- appero.json -------------------------------------------------------
  let appero = null;
  if (apperoText == null) {
    add({ id: 'appero.missing', area: 'listing', level: 'blocking', title: 'appero.json not found', why: 'APPerò needs appero.json in the repository root to know the category, texts and privacy policy of your app.', evidence: 'File not found at the repository root.', fix: 'Add appero.json (see the guide) and publish a new release.', docs: '#6-apperojson' });
  } else {
    try { appero = JSON.parse(apperoText); } catch (e) {
      add({ id: 'appero.json-syntax', area: 'listing', level: 'blocking', title: 'appero.json is not valid JSON', why: 'The store cannot read the file.', evidence: String(e.message), fix: 'Fix the JSON syntax (a linter or "node -e" will point to the position).', docs: '#6-apperojson' });
    }
  }
  if (appero && typeof appero === 'object' && !Array.isArray(appero)) {
    validateAppero(appero).forEach((f) => findings.push(f));
    extracted.appero = appero;
  } else if (appero !== null) {
    add({ id: 'appero.invalid', area: 'listing', level: 'blocking', title: 'appero.json must be a JSON object', why: 'The store cannot read the file.', evidence: typeof appero, fix: 'Use an object, see the guide.', docs: '#6-apperojson' });
    appero = null;
  }

  // Descriptions
  for (const lang of ['it', 'en']) {
    const rel = appero?.description?.[lang];
    if (typeof rel !== 'string') continue;
    const text = await readRepoFile(rel).catch(() => null);
    if (text == null) {
      add({ id: `listing.description-${lang}-missing`, area: 'listing', level: 'blocking', title: `Description file not found: ${rel}`, why: 'The store page shows this text to users.', evidence: `appero.json points to "${rel}" but the file is not in the repository.`, fix: `Create ${rel} with 300 to 2000 characters.`, docs: '#step-4-store-files' });
      continue;
    }
    extracted.descriptions[lang] = text.trim();
    const len = text.trim().length;
    if (len < MD_MIN || len > MD_MAX) {
      add({ id: `listing.description-${lang}-length`, area: 'listing', level: 'improve', title: `Description (${lang.toUpperCase()}) has ${len} characters`, why: `A good store description is between ${MD_MIN} and ${MD_MAX} characters: enough to explain the app, short enough to read.`, evidence: `${rel}: ${len} characters.`, fix: len < MD_MIN ? 'Say what the app does, for whom, and its main features.' : 'Shorten the text.', docs: '#step-4-store-files' });
    }
  }

  // ---- reachability ------------------------------------------------------
  const appUrl = url || appero?.url;
  let page = null;
  let html = null;
  if (!appUrl || typeof appUrl !== 'string') {
    add({ id: 'reach.no-url', area: 'reachability', level: 'blocking', title: 'No app URL to check', why: 'Without a public URL the store cannot open or test the app.', evidence: 'appero.json has no valid "url".', fix: 'Set "url" in appero.json to the public HTTPS address of the app.', docs: '#6-apperojson' });
  } else {
    const unsafe = unsafeUrlReason(appUrl);
    if (unsafe) {
      add({ id: unsafe === 'not HTTPS' ? 'reach.not-https' : 'reach.unsafe-host', area: 'reachability', level: 'blocking', title: `The app URL is not acceptable (${unsafe})`, why: 'PWAs need a public HTTPS address on a real domain.', evidence: appUrl, fix: 'Host the app over HTTPS on a public domain (GitHub Pages works).', docs: '#step-1-hosting-over-https' });
    } else {
      page = await fetchChain(appUrl, { ...net, readBody: true });
      extracted.finalUrl = page.finalUrl;
      extracted.timeMs = page.timeMs;
      if (page.error) {
        add({ id: 'reach.unreachable', area: 'reachability', level: 'blocking', title: 'The app cannot be reached', why: 'A link that does not work means the app is rejected.', evidence: `${appUrl}: ${page.error}`, fix: 'Check that the site is published and the URL in appero.json is correct.', docs: '#step-1-hosting-over-https' });
        page = null;
      } else if (page.status !== 200) {
        add({ id: 'reach.status', area: 'reachability', level: 'blocking', title: `The app answers with HTTP ${page.status}`, why: 'The home page must open without login and answer 200.', evidence: `${page.finalUrl} -> ${page.status}`, fix: 'Make the start page public and reachable.', docs: '#step-1-hosting-over-https' });
        page = null;
      } else {
        html = page.body;
        if (page.redirects.some((r) => !r.to.startsWith('https://'))) {
          add({ id: 'reach.redirect-http', area: 'reachability', level: 'blocking', title: 'The app redirects to plain HTTP', why: 'Every step must stay on HTTPS.', evidence: page.redirects.map((r) => `${r.status} ${r.from} -> ${r.to}`).join('\n'), fix: 'Fix the redirect target.', docs: '#step-1-hosting-over-https' });
        } else if (page.redirects.length > 2) {
          add({ id: 'reach.redirects', area: 'reachability', level: 'improve', title: `${page.redirects.length} redirects before the home page`, why: 'Each redirect slows down the first load.', evidence: page.redirects.map((r) => `${r.status} ${r.from} -> ${r.to}`).join('\n'), fix: 'Put the final address in appero.json.', docs: '#step-1-hosting-over-https' });
        }
        if (page.timeMs > SLOW_MS) {
          add({ id: 'reach.slow', area: 'reachability', level: 'improve', title: `Slow first response (${page.timeMs} ms)`, why: 'Users leave apps that take more than a few seconds to answer.', evidence: `${page.finalUrl}: ${page.timeMs} ms.`, fix: 'Use a CDN or static hosting and reduce the size of the home page.' });
        } else if (page.timeMs > TIP_SLOW_MS) {
          add({ id: 'reach.slowish', area: 'reachability', level: 'tip', title: `First response in ${page.timeMs} ms`, why: 'Under 1.5 seconds feels instant.', evidence: `${page.finalUrl}: ${page.timeMs} ms.`, fix: 'Reduce the size of the home page.' });
        }
        if (!page.contentType.includes('html')) {
          add({ id: 'reach.not-html', area: 'reachability', level: 'improve', title: 'The home page is not served as HTML', why: 'Browsers need a text/html page to install the app.', evidence: `content-type: ${page.contentType || '(none)'}`, fix: 'Serve an HTML document at the start URL.' });
        }
      }
    }
  }

  // ---- manifest + service worker ----------------------------------------
  let manifest = null;
  let startUrl = null;
  if (html != null) {
    const doc = parseHtml(html);
    manifest = await checkManifest({ doc, base: page.finalUrl, add, net, extracted });
    if (manifest) startUrl = resolve(manifest.start_url || './', extracted.manifestUrl);
    if (!doc.hasViewport) add({ id: 'html.viewport', area: 'installability', level: 'improve', title: 'Missing viewport meta tag', why: 'Without it the page is not responsive on phones.', evidence: 'No <meta name="viewport"> in the home page.', fix: 'Add <meta name="viewport" content="width=device-width, initial-scale=1">.' });
    if (!doc.hasAppleTouchIcon) add({ id: 'html.apple-touch-icon', area: 'installability', level: 'improve', title: 'No apple-touch-icon', why: 'iPhone and iPad use it as the home screen icon; without it they show a blurry screenshot.', evidence: 'No <link rel="apple-touch-icon"> in the home page.', fix: 'Add <link rel="apple-touch-icon" href="icons/icon-192.png">.', docs: '#step-2-web-app-manifest' });
    await checkServiceWorker({ doc, base: page.finalUrl, startUrl, add, net });
  }

  // ---- privacy policy / support -----------------------------------------
  for (const [field, level, id] of [['privacyPolicy', 'blocking', 'listing.privacy-unreachable'], ['support', 'improve', 'listing.support-unreachable']]) {
    const target = appero?.[field];
    if (typeof target !== 'string' || !target.startsWith('https://')) continue;
    if (unsafeUrlReason(target)) continue;
    const r = await fetchChain(target, { ...net, readBody: false });
    if (!r.ok) {
      add({ id, area: 'listing', level, title: `${field} link does not work`, why: field === 'privacyPolicy' ? 'Every app needs a public privacy policy; a broken link means rejection.' : 'Users need a place to ask for help.', evidence: `${target}: ${r.error || `HTTP ${r.status}`}`, fix: `Publish the page or fix the URL of ${field} in appero.json.`, docs: '#6-apperojson' });
    }
  }

  const summary = summarize(findings);
  return { ...summary, rulesVersion: RULES_VERSION, findings, extracted: { ...extracted, manifest } };
}

async function checkManifest({ doc, base, add, net, extracted }) {
  const area = 'installability';
  if (!doc.manifestHref) {
    add({ id: 'manifest.link-missing', area, level: 'blocking', title: 'The home page does not link a manifest', why: 'Without a web app manifest the browser cannot offer to install the app.', evidence: 'No <link rel="manifest"> found.', fix: 'Add <link rel="manifest" href="manifest.webmanifest"> to the <head>.', docs: '#step-2-web-app-manifest' });
    return null;
  }
  const manifestUrl = resolve(doc.manifestHref, base);
  extracted.manifestUrl = manifestUrl;
  const res = manifestUrl && !unsafeUrlReason(manifestUrl) ? await fetchChain(manifestUrl, { ...net, readBody: true }) : { ok: false, error: 'invalid manifest URL' };
  if (!res.ok) {
    add({ id: 'manifest.unreachable', area, level: 'blocking', title: 'The manifest cannot be loaded', why: 'The store and the browser read name, icons and colours from it.', evidence: `${manifestUrl}: ${res.error || `HTTP ${res.status}`}`, fix: 'Check the path in <link rel="manifest">.', docs: '#step-2-web-app-manifest' });
    return null;
  }
  let m;
  try { m = JSON.parse(res.body); } catch (e) {
    add({ id: 'manifest.invalid-json', area, level: 'blocking', title: 'The manifest is not valid JSON', why: 'The store and the browser cannot read it.', evidence: String(e.message), fix: 'Fix the JSON syntax.', docs: '#step-2-web-app-manifest' });
    return null;
  }
  const blocking = (id, title, why, evidence, fix) => add({ id, area, level: 'blocking', title, why, evidence, fix, docs: '#step-2-web-app-manifest' });
  if (!m.name && !m.short_name) blocking('manifest.name', 'The manifest has no name', 'The name is what users see in the store and on the home screen.', 'Neither "name" nor "short_name" is set.', 'Add "name" and "short_name".');
  else if (!m.short_name) add({ id: 'manifest.short-name', area, level: 'improve', title: 'No short_name', why: 'The home screen label is truncated without it.', evidence: '"short_name" missing.', fix: 'Add "short_name" (up to 12 characters).', docs: '#step-2-web-app-manifest' });
  else if (m.short_name.length > 12) add({ id: 'manifest.short-name-long', area, level: 'tip', title: `short_name is ${m.short_name.length} characters`, why: 'Home screens truncate labels longer than about 12 characters.', evidence: m.short_name, fix: 'Shorten it.', docs: '#step-2-web-app-manifest' });
  if (!m.start_url) blocking('manifest.start-url', 'The manifest has no start_url', 'Installed apps need a page to open.', '"start_url" missing.', 'Add "start_url": "./".');
  if (!['standalone', 'fullscreen', 'minimal-ui'].includes(m.display)) blocking('manifest.display', 'The manifest does not ask for an app-like window', 'The app would open as a normal browser tab.', `display: ${m.display ?? '(not set)'}`, 'Set "display": "standalone".');
  if (!m.theme_color || !m.background_color) add({ id: 'manifest.colors', area, level: 'improve', title: 'theme_color or background_color missing', why: 'They colour the splash screen and the window frame.', evidence: `theme_color: ${m.theme_color ?? '-'}, background_color: ${m.background_color ?? '-'}`, fix: 'Set both colours.', docs: '#step-2-web-app-manifest' });
  if (!m.lang) add({ id: 'manifest.lang', area, level: 'tip', title: 'No lang in the manifest', why: 'It helps screen readers and the store pick the right language.', evidence: '"lang" missing.', fix: 'Add "lang": "it" (or the main language of the app).', docs: '#step-2-web-app-manifest' });
  if (!m.id) add({ id: 'manifest.id', area, level: 'tip', title: 'No id in the manifest', why: 'A stable id keeps the app identity when its URL changes.', evidence: '"id" missing.', fix: 'Add "id": "./".', docs: '#step-2-web-app-manifest' });

  const icons = Array.isArray(m.icons) ? m.icons : [];
  if (!icons.some((i) => hasSize(i, 192))) blocking('manifest.icon-192', 'No 192x192 icon', 'Android needs it for the home screen.', `${icons.length} icons declared.`, 'Add icons/icon-192.png and declare it.');
  if (!icons.some((i) => hasSize(i, 512))) blocking('manifest.icon-512', 'No 512x512 icon', 'The store and the splash screen use the large icon.', `${icons.length} icons declared.`, 'Add icons/icon-512.png and declare it.');
  if (!icons.some((i) => hasSize(i, 512) && isMaskable(i))) blocking('manifest.icon-maskable', 'No 512x512 maskable icon', 'Without a maskable icon Android shows your icon inside a white square.', 'No icon with "purpose": "maskable" and sizes 512x512.', 'Add a maskable 512 px icon with a safe zone (keep the artwork in the central 80%).');

  const shots = Array.isArray(m.screenshots) ? m.screenshots : [];
  const narrow = shots.filter((s) => s.form_factor === 'narrow');
  if (narrow.length < 2) blocking('manifest.screenshots-narrow', `Only ${narrow.length} phone screenshot${narrow.length === 1 ? '' : 's'} (2 needed)`, 'The store page and the install dialog show them.', `${shots.length} screenshots declared, ${narrow.length} with form_factor "narrow".`, 'Add at least 2 screenshots with "form_factor": "narrow".');
  if (!shots.some((s) => s.form_factor === 'wide')) add({ id: 'manifest.screenshots-wide', area, level: 'tip', title: 'No desktop screenshot', why: 'Desktop users see wide screenshots in the install dialog.', evidence: 'No screenshot with form_factor "wide".', fix: 'Add a 1920x1080 screenshot.', docs: '#step-2-web-app-manifest' });

  // reachability of the declared images (at most 12)
  const seen = new Set();
  const images = [...icons.map((i) => ['icon', i]), ...shots.map((s) => ['screenshot', s])].filter(([, x]) => x?.src).slice(0, 12);
  for (const [kind, img] of images) {
    const u = resolve(img.src, manifestUrl);
    if (!u || seen.has(u)) continue;
    seen.add(u);
    const r = unsafeUrlReason(u) ? { ok: false, error: 'invalid URL' } : await fetchChain(u, { ...net, readBody: false });
    if (!r.ok) blocking(`manifest.${kind}-unreachable`, `A declared ${kind} cannot be loaded`, 'Broken images make the app look unfinished.', `${img.src} -> ${r.error || `HTTP ${r.status}`}`, 'Fix the path or add the file.');
    else if (!r.contentType.startsWith('image/')) add({ id: `manifest.${kind}-type`, area, level: 'improve', title: `A declared ${kind} is not served as an image`, why: 'Browsers ignore images with the wrong content type.', evidence: `${img.src}: ${r.contentType || '(none)'}`, fix: 'Serve it with an image/* content type.', docs: '#step-2-web-app-manifest' });
  }

  // data for the listing
  const maskable512 = icons.find((i) => i.src && isMaskable(i) && hasSize(i, 512));
  const anyIcons = icons.filter((i) => i.src && !isMaskable(i)).sort((a, b) => Math.max(...sizesOf(b).map((s) => sizeOf(s).width), 0) - Math.max(...sizesOf(a).map((s) => sizeOf(s).width), 0));
  const best = maskable512 || anyIcons[0] || icons.find((i) => i.src);
  extracted.iconUrl = best ? resolve(best.src, manifestUrl) : null;
  extracted.iconMaskable = Boolean(best && isMaskable(best) && hasSize(best, 512));
  extracted.screenshots = shots.filter((s) => s.src).map((s) => ({ url: resolve(s.src, manifestUrl), ...sizeOf(sizesOf(s)[0]), formFactor: s.form_factor || 'narrow' }));
  return m;
}

const REGISTER_RE = /serviceWorker\s*\.\s*register\s*\(\s*(?:(['"`])([^'"`]+)\1)?/g;

async function checkServiceWorker({ doc, base, startUrl, add, net }) {
  const area = 'serviceWorker';
  const sources = doc.scripts.filter((s) => !s.src).map((s) => s.inline);
  const external = doc.scripts.filter((s) => s.src).map((s) => resolve(s.src, base)).filter((u) => u && new URL(u).origin === new URL(base).origin && !unsafeUrlReason(u)).slice(0, 6);
  for (const u of external) {
    const r = await fetchChain(u, { ...net, readBody: true });
    if (r.ok) sources.push(r.body);
  }
  let registered = false;
  let swPath = null;
  for (const src of sources) {
    for (const m of src.matchAll(REGISTER_RE)) { registered = true; if (m[2] && !swPath) swPath = m[2]; }
  }
  if (!registered) {
    add({ id: 'sw.not-registered', area, level: 'blocking', title: 'No service worker registration found', why: 'A service worker is what makes the app work offline and installable everywhere.', evidence: `Looked at ${sources.length} script${sources.length === 1 ? '' : 's'} loaded by the home page for navigator.serviceWorker.register().`, fix: 'Register a service worker from the start page: navigator.serviceWorker.register("sw.js").', docs: '#step-3-service-worker-that-works-offline' });
    return;
  }
  if (!swPath) {
    add({ id: 'sw.dynamic-path', area, level: 'tip', title: 'Service worker path is not a plain string', why: 'The basic check could only guess its location (sw.js).', evidence: 'register() is called with a variable or an expression.', fix: 'If you use a bundler plugin, ignore this.', docs: '#step-3-service-worker-that-works-offline' });
    swPath = 'sw.js';
  }
  const swUrl = resolve(swPath, base);
  const res = swUrl && !unsafeUrlReason(swUrl) ? await fetchChain(swUrl, { ...net, readBody: true }) : { ok: false, error: 'invalid URL' };
  if (!res.ok) {
    add({ id: 'sw.unreachable', area, level: 'blocking', title: 'The service worker file cannot be loaded', why: 'The registration fails, so there is no offline support.', evidence: `${swUrl}: ${res.error || `HTTP ${res.status}`}`, fix: 'Check the path passed to register().', docs: '#step-3-service-worker-that-works-offline' });
    return;
  }
  if (!/javascript|ecmascript/.test(res.contentType)) add({ id: 'sw.mime', area, level: 'improve', title: 'The service worker is not served as JavaScript', why: 'Browsers refuse to register a service worker with a wrong MIME type.', evidence: `content-type: ${res.contentType || '(none)'}`, fix: 'Serve it as text/javascript.' });
  const code = res.body;
  if (!/addEventListener\s*\(\s*['"]fetch['"]|\bonfetch\s*=|workbox/i.test(code)) {
    add({ id: 'sw.no-fetch', area, level: 'blocking', title: 'The service worker does not handle fetch events', why: 'Without a fetch handler the app cannot answer requests while offline.', evidence: 'No "fetch" event listener found in the worker.', fix: 'Add a fetch handler that serves cached files, or use a Workbox plugin.', docs: '#step-3-service-worker-that-works-offline' });
  } else if (!/caches\s*\.|workbox|CacheStorage/i.test(code)) {
    add({ id: 'sw.no-cache', area, level: 'improve', title: 'The service worker does not seem to use the cache', why: 'Offline support needs files stored in the Cache API.', evidence: 'No use of caches.* or Workbox found.', fix: 'Pre-cache the app shell during the install event.', docs: '#step-3-service-worker-that-works-offline' });
  }
  if (startUrl) {
    const scope = new URL('.', swUrl).pathname;
    if (!new URL(startUrl).pathname.startsWith(scope) || new URL(startUrl).origin !== new URL(swUrl).origin) {
      add({ id: 'sw.scope', area, level: 'blocking', title: 'The service worker scope does not cover start_url', why: 'A worker only controls pages in its own folder and below.', evidence: `worker: ${swUrl} (scope ${scope}), start_url: ${startUrl}`, fix: 'Serve the worker from the app root.', docs: '#step-3-service-worker-that-works-offline' });
    }
  }
}

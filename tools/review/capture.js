// Evidence collection with a real browser (Playwright Chromium). No secrets, no model: it only observes.
// The page is untrusted: everything captured is data. Cookie VALUES are never stored, only names and attributes.
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { MAX_SCREENSHOTS, MAX_SCREENSHOT_BYTES, cleanText } from './schema.js';

const MOBILE = { width: 390, height: 844 };
const DESKTOP = { width: 1280, height: 800 };
const SMALL = { width: 360, height: 640 };
const IPHONE_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1 APPeroReviewBot/1.0';

export function loadPlaywright() {
  const req = createRequire(import.meta.url);
  try { return req('playwright'); } catch { return req(`${process.env.NODE_PATH?.split(':')[0] || '/opt/node-tools/node_modules'}/playwright`); }
}

const hostOf = (u) => { try { return new URL(u).hostname.toLowerCase(); } catch { return ''; } };
const isThird = (host, pageHost) => host && !(host === pageHost || host.endsWith(`.${pageHost}`) || pageHost.endsWith(`.${host}`));

/** Page-side function: finds a cookie/consent banner and describes its buttons. Runs inside the page. */
export function detectBannerInPage() {
  const VENDORS = [['onetrust', /onetrust|optanon/i], ['cookiebot', /cookiebot|CybotCookiebot/i], ['iubenda', /iubenda/i], ['didomi', /didomi/i], ['quantcast', /qc-cmp|quantcast/i], ['usercentrics', /usercentrics/i], ['cookieconsent', /cc-window|cookieconsent/i], ['klaro', /klaro/i], ['complianz', /cmplz/i]];
  const KEY = /cookie|consent|consenso|gdpr|cmp|privacy-banner|tracking|tracciamento/i;
  const vis = (el) => { const r = el.getBoundingClientRect(); const s = getComputedStyle(el); return r.width > 20 && r.height > 12 && s.visibility !== 'hidden' && s.display !== 'none' && Number(s.opacity) > 0.05; };
  const cands = [];
  for (const el of document.querySelectorAll('div,section,aside,dialog,form,[role=dialog],[role=alertdialog],[aria-modal]')) {
    if (!vis(el)) continue;
    const s = getComputedStyle(el);
    const label = `${el.id} ${el.className && el.className.baseVal === undefined ? el.className : ''} ${el.getAttribute('aria-label') || ''} ${el.getAttribute('role') || ''}`;
    const txt = (el.innerText || '').slice(0, 1500);
    const positioned = ['fixed', 'sticky'].includes(s.position) || el.matches('dialog,[role=dialog],[role=alertdialog],[aria-modal]');
    const mentions = /cookie|consens|consent|tracciament|tracking/i.test(txt);
    const hasButtons = el.querySelectorAll('button,a[role=button],[role=button],input[type=button],input[type=submit]').length >= 1;
    if ((KEY.test(label) && hasButtons) || (positioned && mentions && hasButtons && txt.length < 1400)) cands.push({ el, area: el.getBoundingClientRect().width * el.getBoundingClientRect().height, depth: 0 });
  }
  if (!cands.length) return { detected: false };
  cands.sort((a, b) => a.area - b.area); // the innermost matching container is the banner itself
  const box = cands.find((c) => c.area > 3000)?.el || cands[0].el;
  const rect = box.getBoundingClientRect();
  const vendorSrc = `${box.outerHTML.slice(0, 600)} ${document.documentElement.outerHTML.slice(0, 4000)}`;
  const vendor = (VENDORS.find(([, re]) => re.test(vendorSrc)) || [null])[0];
  const visBtn = (el) => { const r = el.getBoundingClientRect(); return r.width > 4 && r.height > 4 && getComputedStyle(el).display !== 'none' && getComputedStyle(el).visibility !== 'hidden'; };
  const buttons = [...box.querySelectorAll('button,a,[role=button],input[type=button],input[type=submit],input[type=checkbox],[role=switch]')].filter(visBtn).slice(0, 12).map((b, i) => {
    const r = b.getBoundingClientRect(); const s = getComputedStyle(b);
    b.setAttribute('data-appero-btn', String(i));
    const label = (b.innerText || b.value || b.getAttribute('aria-label') || '').trim().slice(0, 60);
    return { index: i, text: label, tag: b.tagName.toLowerCase(), isButton: /button/i.test(b.tagName) || b.getAttribute('role') === 'button', width: Math.round(r.width), height: Math.round(r.height), background: s.backgroundColor, color: s.color, fontSize: s.fontSize, checked: b.checked ?? b.getAttribute('aria-checked') ?? null };
  });
  box.setAttribute('data-appero-banner', '1');
  return { detected: true, vendor, text: (box.innerText || '').trim().slice(0, 700), rect: { x: Math.round(rect.x), y: Math.round(rect.y), width: Math.round(rect.width), height: Math.round(rect.height) }, position: getComputedStyle(box).position, buttons, hasDialogRole: /dialog/.test(box.getAttribute('role') || '') || box.tagName === 'DIALOG', preferencesLink: [...document.querySelectorAll('a,button')].some((a) => /preferenze (sui )?cookie|cookie (settings|preferences)|gestisci (i )?cookie|manage cookies/i.test(a.innerText || '')) };
}

/** Page-side function: structure of the page used for the textual evidence. */
export function domSummaryInPage() {
  const q = (s) => [...document.querySelectorAll(s)];
  const vis = (el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
  const text = (document.body?.innerText || '').replace(/\n{3,}/g, '\n\n');
  const links = q('a[href]');
  return {
    title: document.title, lang: document.documentElement.lang || null, text: text.slice(0, 7000), textLength: text.length,
    headings: q('h1,h2,h3').slice(0, 25).map((h) => `${h.tagName.toLowerCase()}: ${(h.innerText || '').trim().slice(0, 100)}`),
    landmarks: { main: q('main,[role=main]').length, nav: q('nav,[role=navigation]').length, header: q('header,[role=banner]').length, footer: q('footer,[role=contentinfo]').length },
    counts: { links: links.length, buttons: q('button,[role=button]').length, images: q('img').length, imagesWithoutAlt: q('img:not([alt])').length, inputs: q('input,select,textarea').length, inputsWithoutLabel: q('input:not([type=hidden]):not([type=submit]):not([type=button]),select,textarea').filter((i) => !i.labels?.length && !i.getAttribute('aria-label') && !i.getAttribute('aria-labelledby')).length, iframes: q('iframe').length, videos: q('video,audio').length },
    iframes: q('iframe').slice(0, 8).map((f) => f.src || ''),
    viewportMeta: document.querySelector('meta[name=viewport]')?.content || null,
    horizontalOverflow: document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
    privacyLink: links.find((a) => /privacy|informativa/i.test(`${a.innerText} ${a.href}`))?.href || null,
    termsLink: links.find((a) => /terms|termini|condizioni/i.test(`${a.innerText} ${a.href}`))?.href || null,
    supportLink: links.find((a) => /support|assistenza|contatt|contact|mailto:/i.test(`${a.innerText} ${a.href}`))?.href || null,
    internalLinks: links.filter((a) => a.origin === location.origin && vis(a)).slice(0, 12).map((a) => ({ text: (a.innerText || a.getAttribute('aria-label') || '').trim().slice(0, 50), href: a.href })),
    externalLinks: [...new Set(links.filter((a) => a.origin !== location.origin && /^https?:/.test(a.href)).map((a) => new URL(a.href).hostname))].slice(0, 15),
    forms: q('form').slice(0, 6).map((f) => ({ fields: [...f.elements].filter((e) => e.name || e.id).slice(0, 12).map((e) => `${e.type || e.tagName.toLowerCase()}:${e.name || e.id}`) })),
    permissionApis: { geolocationInSource: /geolocation\.(getCurrentPosition|watchPosition)/.test(document.documentElement.outerHTML.slice(0, 200000)) },
  };
}

async function snapshotState(context, page, tracker) {
  const cookies = (await context.cookies()).map((c) => ({ name: c.name, domain: c.domain, session: c.expires === -1, days: c.expires === -1 ? null : Math.round((c.expires - Date.now() / 1000) / 86400), secure: c.secure, sameSite: c.sameSite }));
  const storage = await page.evaluate(async () => ({
    local: Object.keys(localStorage).slice(0, 40), session: Object.keys(sessionStorage).slice(0, 40),
    indexedDb: (await indexedDB.databases?.().catch(() => []) || []).map((d) => d.name).slice(0, 10),
    serviceWorker: Boolean(navigator.serviceWorker?.controller) || (await navigator.serviceWorker?.getRegistrations?.().then((r) => r.length > 0).catch(() => false)),
  })).catch(() => ({ local: [], session: [], indexedDb: [], serviceWorker: false }));
  return { cookies, storage, requests: tracker.snapshot() };
}

function makeTracker(pageHost) {
  const reqs = [];
  return {
    attach(page) {
      page.on('response', (r) => { const u = r.url(); if (!u.startsWith('http')) return; const h = hostOf(u); reqs.push({ host: h, thirdParty: isThird(h, pageHost), status: r.status(), type: r.request().resourceType(), path: new URL(u).pathname.slice(0, 80), queryParams: [...new URL(u).searchParams.keys()].slice(0, 6) }); });
    },
    snapshot() {
      const hosts = new Map();
      for (const r of reqs) { const e = hosts.get(r.host) ?? { host: r.host, thirdParty: r.thirdParty, count: 0, types: new Set(), failed: 0 }; e.count += 1; e.types.add(r.type); if (r.status >= 400) e.failed += 1; hosts.set(r.host, e); }
      return { total: reqs.length, failedOwn: reqs.filter((r) => !r.thirdParty && r.status >= 400).map((r) => `${r.status} ${r.path}`).slice(0, 15), hosts: [...hosts.values()].map((h) => ({ ...h, types: [...h.types] })).sort((a, b) => b.count - a.count).slice(0, 40) };
    },
    count: () => reqs.length,
  };
}

/** Saves a JPEG that fits the size cap (lowering quality as needed). Returns the descriptor or null. */
async function shot(page, shots, outDir, name, viewport, caption, opts = {}) {
  if (shots.length >= MAX_SCREENSHOTS) return null;
  let buf;
  for (const quality of [72, 55, 40, 28]) {
    buf = await page.screenshot({ type: 'jpeg', quality, fullPage: false, animations: 'disabled', ...opts }).catch(() => null);
    if (!buf || buf.length <= MAX_SCREENSHOT_BYTES) break;
  }
  if (!buf || buf.length > MAX_SCREENSHOT_BYTES) return null;
  const file = `${String(shots.length + 1).padStart(2, '0')}-${name}.jpg`;
  writeFileSync(path.join(outDir, file), buf);
  const vp = page.viewportSize();
  const d = { name: file, viewport, caption: cleanText(caption, 160), width: vp?.width ?? 0, height: vp?.height ?? 0, bytes: buf.length };
  shots.push(d);
  return d;
}

const REJECT = /rifiut|reject|decline|deny|necessari|necessary|essential|solo tecnici|only (the )?necessary|continua senza|continue without/i;
const ACCEPT = /accett|accept|consent|agree|ok\b|va bene|allow all|consenti/i;

/**
 * Observes an app. Returns { evidence, screenshots, validRefs }; writes the images into outDir.
 * @param {string} url https address of the app
 */
export async function capture(url, { outDir, playwright = loadPlaywright(), idleMs = Number(process.env.CAPTURE_IDLE_MS) || 6000, log = () => {} } = {}) {
  mkdirSync(outDir, { recursive: true });
  const pageHost = hostOf(url);
  const launch = { args: ['--no-sandbox'] };
  if (process.env.HTTPS_PROXY) launch.proxy = { server: process.env.HTTPS_PROXY, bypass: 'localhost,127.0.0.1' };
  const browser = await playwright.chromium.launch(launch);
  const shots = [];
  const ev = { url, pageHost, capturedAt: new Date().toISOString(), notes: [] };
  try {
    log('step 1: mobile first start'); // ---- 1. Mobile, clean profile, first start (nothing is clicked before the network inventory)
    const mctx = await browser.newContext({ viewport: MOBILE, deviceScaleFactor: 1, isMobile: true, hasTouch: true, userAgent: IPHONE_UA, locale: 'it-IT', serviceWorkers: 'allow' });
    const tracker = makeTracker(pageHost);
    const page = await mctx.newPage();
    tracker.attach(page);
    const errors = []; const pageErrors = [];
    page.on('console', (m) => { if (m.type() === 'error') errors.push(cleanText(m.text(), 200)); });
    page.on('pageerror', (e) => pageErrors.push(cleanText(e.message, 200)));
    const t0 = Date.now();
    const res = await page.goto(url, { waitUntil: 'load', timeout: 30000 }).catch((e) => { ev.notes.push(`load failed: ${cleanText(e.message, 160)}`); return null; });
    ev.load = { status: res?.status() ?? null, finalUrl: page.url(), ms: Date.now() - t0 };
    await page.waitForTimeout(idleMs);
    ev.firstStart = await snapshotState(mctx, page, tracker);
    ev.dom = await page.evaluate(domSummaryInPage).catch(() => null);
    await shot(page, shots, outDir, 'home-mobile', 'mobile-390', 'Prima schermata a 390x844, prima di qualunque interazione');

    log('step 2: cookie banner'); // ---- 2. Cookie banner
    const banner = await page.evaluate(detectBannerInPage).catch(() => ({ detected: false }));
    ev.cookieBanner = banner;
    if (banner.detected) {
      await shot(page, shots, outDir, 'cookie-banner', 'mobile-390', 'Banner dei cookie al primo avvio');
      const rejectBtn = banner.buttons.find((b) => REJECT.test(b.text)) || banner.buttons.find((b) => /^(x|×|✕|chiudi|close)$/i.test(b.text));
      const acceptBtn = banner.buttons.find((b) => ACCEPT.test(b.text) && !REJECT.test(b.text));
      ev.cookieBanner.analysis = {
        hasReject: Boolean(banner.buttons.find((b) => REJECT.test(b.text))), hasCloseX: Boolean(banner.buttons.find((b) => /^(x|×|✕|chiudi|close)$/i.test(b.text))), hasAccept: Boolean(acceptBtn),
        rejectArea: rejectBtn ? rejectBtn.width * rejectBtn.height : null, acceptArea: acceptBtn ? acceptBtn.width * acceptBtn.height : null,
        rejectIsButton: rejectBtn?.isButton ?? null, acceptIsButton: acceptBtn?.isButton ?? null,
        preCheckedBoxes: banner.buttons.filter((b) => b.checked === true || b.checked === 'true').map((b) => b.text),
      };
      if (rejectBtn) {
        await page.locator(`[data-appero-btn="${rejectBtn.index}"]`).first().click({ timeout: 4000 }).catch((e) => ev.notes.push(`reject click failed: ${cleanText(e.message, 120)}`));
        await page.waitForTimeout(Math.min(idleMs, 3000));
        ev.afterReject = await snapshotState(mctx, page, tracker);
        ev.afterReject.bannerStillVisible = Boolean(await page.evaluate(() => { const b = document.querySelector('[data-appero-banner]'); if (!b) return false; const r = b.getBoundingClientRect(); return r.width > 20 && r.height > 12 && getComputedStyle(b).display !== 'none'; }).catch(() => false));
        await shot(page, shots, outDir, 'after-reject', 'mobile-390', 'Dopo aver rifiutato i cookie');
        await page.reload({ waitUntil: 'load', timeout: 20000 }).catch(() => {});
        await page.waitForTimeout(1500);
        ev.afterReject.bannerAfterReload = (await page.evaluate(detectBannerInPage).catch(() => ({ detected: false }))).detected;
      } else ev.notes.push('banner detected but no reject control found');
      await page.setViewportSize(SMALL);
      await shot(page, shots, outDir, 'banner-360', 'mobile-360', 'Banner a 360x640 (tutti i pulsanti visibili?)');
      await page.setViewportSize(MOBILE);
      ev.acceptButtonText = acceptBtn?.text ?? null;
    }

    log('step 3: exploration'); // ---- 3. Scripted exploration of the main navigation (max 4 steps, always back to the start)
    ev.exploration = [];
    const targets = (ev.dom?.internalLinks ?? []).filter((l) => l.href && l.href.split('#')[0] !== url.split('#')[0]).slice(0, 4);
    for (const [i, t] of targets.entries()) {
      const step = { link: cleanText(t.text, 50), href: t.href };
      try {
        const r = await page.goto(t.href, { waitUntil: 'load', timeout: 15000 });
        step.status = r?.status() ?? null;
        await page.waitForTimeout(800);
        const d = await page.evaluate(domSummaryInPage);
        step.title = d.title; step.textLength = d.textLength; step.text = d.text.slice(0, 600); step.overflow = d.horizontalOverflow;
        if (i < 3) await shot(page, shots, outDir, `page-${i + 1}`, 'mobile-390', `Pagina interna: ${cleanText(t.text || t.href, 60)}`);
      } catch (e) { step.error = cleanText(e.message, 120); }
      ev.exploration.push(step);
    }
    await page.goto(url, { waitUntil: 'load', timeout: 20000 }).catch(() => {});

    log('step 4: standalone and offline'); // ---- 4. Installed look (display-mode: standalone) and offline behaviour
    try {
      const cdp = await mctx.newCDPSession(page);
      await cdp.send('Emulation.setEmulatedMedia', { features: [{ name: 'display-mode', value: 'standalone' }] });
      ev.standalone = { matches: await page.evaluate(() => matchMedia('(display-mode: standalone)').matches) };
      await shot(page, shots, outDir, 'standalone', 'mobile-390', 'Con display-mode: standalone (aspetto da app installata)');
      await cdp.send('Emulation.setEmulatedMedia', { features: [{ name: 'display-mode', value: 'browser' }] });
    } catch (e) { ev.notes.push(`standalone emulation unavailable: ${cleanText(e.message, 100)}`); }
    try {
      await page.evaluate(() => Promise.race([navigator.serviceWorker?.ready, new Promise((r) => setTimeout(r, 3000))])).catch(() => {});
      await page.waitForTimeout(800);
      await page.reload({ waitUntil: 'load', timeout: 15000 }).catch(() => {});
      await mctx.setOffline(true);
      const r = await page.reload({ waitUntil: 'load', timeout: 12000 }).catch((e) => ({ failed: cleanText(e.message, 100) }));
      const d = r?.failed ? null : await page.evaluate(domSummaryInPage).catch(() => null);
      ev.offline = { reloadFailed: r?.failed ?? null, status: r?.status?.() ?? null, textLength: d?.textLength ?? 0, text: d?.text?.slice(0, 500) ?? '' };
      if (!r?.failed) await shot(page, shots, outDir, 'offline', 'mobile-390', 'Ricarica senza rete');
      await mctx.setOffline(false);
    } catch (e) { ev.notes.push(`offline test failed: ${cleanText(e.message, 100)}`); }
    ev.console = { errors: errors.slice(0, 15), pageErrors: pageErrors.slice(0, 15) };
    ev.manifest = await page.evaluate(async () => {
      const l = document.querySelector('link[rel=manifest]'); if (!l) return null;
      try { const m = await (await fetch(l.href)).json(); return { name: m.name, short_name: m.short_name, display: m.display, lang: m.lang, start_url: m.start_url, scope: m.scope, orientation: m.orientation, icons: (m.icons || []).map((i) => `${i.sizes} ${i.purpose || 'any'}`), screenshots: (m.screenshots || []).length, shortcuts: (m.shortcuts || []).length, categories: m.categories }; } catch { return { error: 'unreadable' }; }
    }).catch(() => null);
    await mctx.close();

    log('step 5: accept path'); // ---- 5. Accept path in a second clean profile (what loads only after consent)
    if (banner.detected && ev.cookieBanner.analysis?.hasAccept) {
      const actx = await browser.newContext({ viewport: MOBILE, isMobile: true, locale: 'it-IT' });
      const at = makeTracker(pageHost); const ap = await actx.newPage(); at.attach(ap);
      try {
        await ap.goto(url, { waitUntil: 'load', timeout: 25000 }); await ap.waitForTimeout(Math.min(idleMs, 3000));
        const b2 = await ap.evaluate(detectBannerInPage);
        const acc = b2.buttons?.find((b) => ACCEPT.test(b.text) && !REJECT.test(b.text));
        if (acc) { await ap.locator(`[data-appero-btn="${acc.index}"]`).first().click({ timeout: 4000 }); await ap.waitForTimeout(Math.min(idleMs, 4000)); ev.afterAccept = await snapshotState(actx, ap, at); }
      } catch (e) { ev.notes.push(`accept path failed: ${cleanText(e.message, 100)}`); }
      await actx.close();
    }

    log('step 6: desktop'); // ---- 6. Desktop
    const dctx = await browser.newContext({ viewport: DESKTOP, locale: 'it-IT' });
    const dp = await dctx.newPage();
    await dp.goto(url, { waitUntil: 'load', timeout: 25000 }).catch(() => {});
    await dp.waitForTimeout(1500);
    ev.desktop = { overflow: (await dp.evaluate(domSummaryInPage).catch(() => ({}))).horizontalOverflow ?? null };
    await shot(dp, shots, outDir, 'home-desktop', 'desktop-1280', 'Prima schermata a 1280x800');
    await dctx.close();
  } finally {
    await browser.close();
  }
  const validRefs = new Set(shots.map((s) => s.name));
  return { evidence: ev, screenshots: shots, validRefs };
}

/** Public, value-free summary of what the app contacts and stores (goes into the review doc). */
export function inventoryOf(ev) {
  const fs = ev.firstStart;
  return {
    thirdPartyHosts: (fs?.requests?.hosts ?? []).filter((h) => h.thirdParty).map((h) => ({ host: h.host, count: h.count, types: h.types })),
    cookiesBeforeConsent: (fs?.cookies ?? []).map((c) => ({ name: cleanText(c.name, 60), domain: cleanText(c.domain, 80), days: c.days })),
    storageKeys: { local: fs?.storage?.local ?? [], session: fs?.storage?.session ?? [] },
    cookieBanner: ev.cookieBanner?.detected ? { detected: true, vendor: ev.cookieBanner.vendor ?? null, hasReject: Boolean(ev.cookieBanner.analysis?.hasReject || ev.cookieBanner.analysis?.hasCloseX), hasAccept: Boolean(ev.cookieBanner.analysis?.hasAccept), bannerAfterReload: ev.afterReject?.bannerAfterReload ?? null } : { detected: false },
    offline: ev.offline ? { works: !ev.offline.reloadFailed && (ev.offline.textLength ?? 0) > 20 } : null,
    consoleErrors: (ev.console?.errors?.length ?? 0) + (ev.console?.pageErrors?.length ?? 0),
  };
}

// Island of the review report page (/{lang}/report/{appId}/). Spec: docs/design/PAGINE.md §11.
import { $, $$, BASE, T, esc, lang, route, safeUrl } from './dom';
import { loadReport, NotFound, type ReportApp, type ReportData } from './report-data';
import { areasChart, bindTips, drawTrend, outcomesChart, trendChart } from './report-charts';
import { icon } from '../lib/icons';
import { confidenceLevel, OUTCOME_BADGE, OUTCOME_ICON, REVIEW_AREAS, shotKind, shotUrl, sortRounds } from '../lib/review';
import { miniMarkdown, shortDate, validTint } from '../lib/format';
import { bandLabel, scoreAria } from '../lib/score';
import type { Key } from '../i18n';
import type { Outcome, ReviewEvidence, ReviewResult, ReviewRound, ReviewShot } from '../data/types';

const root = $('#report-root')!;
const controls = JSON.parse($('#rp-controls')?.textContent ?? '{}') as Record<string, { a: string; t: string; e: string; w: string; we: string }>;
const known = JSON.parse($('#rp-known')?.textContent ?? '{}') as Record<string, ReportApp>;
const ID_RE = /^[a-z0-9][a-z0-9._-]{0,200}$/;
const FIX: Outcome[] = ['blocking', 'improve', 'tip', 'needs_human'];
const nf = () => new Intl.NumberFormat(lang());

// ---------- the app id from the URL ----------
function readAppId(): string {
  const q = new URLSearchParams(location.search).get('app');
  const fromPath = new RegExp(`/report/([^/?#]+)/?$`).exec(location.pathname)?.[1];
  const id = (q ?? (fromPath ? decodeURIComponent(fromPath) : root.dataset.appId) ?? '').toLowerCase();
  return ID_RE.test(id) ? id : '';
}
const appId = readAppId();
if (appId) {
  // Put the pretty URL back after the 404.html redirect (keeps ?demo=1 and the hash).
  const keep = new URLSearchParams(location.search); keep.delete('app');
  const pretty = `${BASE}/${lang()}/report/${encodeURIComponent(appId)}/${keep.size ? `?${keep}` : ''}${location.hash}`;
  if (location.pathname + location.search + location.hash !== pretty) history.replaceState(null, '', pretty);
  for (const a of $$<HTMLAnchorElement>('[data-lang-switch]')) a.href = `${BASE}/${a.dataset.langSwitch}/report/${encodeURIComponent(appId)}/${keep.size ? `?${keep}` : ''}`;
}

// ---------- small helpers ----------
const areaName = (a: string) => T(`rarea.${a}` as Key);
const outcomeName = (o: Outcome) => T(`outcome.${o}` as Key);
const titleOf = (id: string) => (lang() === 'en' && controls[id]?.e) || controls[id]?.t || id;
const pick = (v?: { it?: string; en?: string }) => v?.[lang()] || v?.[lang() === 'it' ? 'en' : 'it'] || '';
const badge = (variant: string, html: string) => `<span class="badge${variant !== 'neutral' ? ` badge--${variant}` : ''}">${html}</span>`;

function shotCaption(s: ReviewShot): string {
  const k = shotKind(s.name);
  if (k.kind === 'page') return T('report.shot.page', { n: k.n ?? 1 });
  const key = `report.shot.${k.kind}` as Key;
  const v = T(key);
  return v !== key ? v : lang() === 'it' && s.caption ? s.caption : T('report.lightbox');
}

function appIcon(app: ReportApp | null, size: number) {
  if (!app?.icon) return `<span class="app-icon rp-icon-fallback" style="--icon-size:${size}px" aria-hidden="true">${esc((app?.name ?? '?').charAt(0).toUpperCase())}</span>`;
  const img = `<img src="${safeUrl(app.icon)}" width="${size}" height="${size}" alt="" decoding="async" data-initial="${esc(app.name.charAt(0).toUpperCase())}">`;
  return app.maskable === false
    ? `<span class="app-icon app-icon--padded" style="--icon-size:${size}px;--icon-bg:${esc(validTint(app.bg) ?? 'var(--color-surface)')}">${img}</span>`
    : img.replace('<img ', `<img class="app-icon" style="--icon-size:${size}px" `);
}

function medal(score: number, sub: string) {
  return `<span class="medal medal--lg medal--pop" role="img" aria-label="${esc(scoreAria(lang(), score))}"><span class="medal__disc" aria-hidden="true">${score}</span><span class="medal__label" aria-hidden="true">${esc(bandLabel(lang(), score))}<small>${esc(sub)}</small></span></span>`;
}

/** Round label + status pill: "Giro 2 di 2 gratuiti", "Giro 3 · In attesa di approvazione". */
function roundPill(r: ReviewRound, freeLimit: number) {
  const n = r.cycleNumber ?? r.number;
  const label = r.trigger === 'admin' ? T('report.roundAdmin', { n }) : r.free === false ? T('report.roundPaid', { n }) : T('report.roundOf', { n, max: freeLimit });
  if (r.status === 'done') return badge('neutral', `<span class="i">${icon('circle-check', 14)}</span>${esc(label)}`);
  const plain = T('report.round', { n });
  if (r.status === 'awaiting_approval') return badge('warning', `<span class="i">${icon('user', 14)}</span>${esc(plain)} · ${esc(T(r.approval ? 'report.st.approved' : 'report.st.awaiting_approval'))}`);
  if (r.status === 'failed') {
    const why = lang() === 'it' && r.failReason ? T('report.st.failedWhy', { why: r.failReason }) : T('report.st.failed');
    return badge('danger', `<span class="i">${icon('octagon-alert', 14)}</span>${esc(plain)} · ${esc(why)}`);
  }
  return badge('info', `<span class="i rp-spin">${icon('refresh-cw', 14)}</span>${esc(plain)} · ${esc(T(r.status === 'queued' ? 'report.st.queued' : 'report.st.running'))}`);
}

function freeRounds(data: ReportData, rounds: ReviewRound[]) {
  if (data.reviewRounds) return { used: data.reviewRounds.used ?? 0, max: data.reviewRounds.freeLimit ?? 2 };
  // Anonymous reader of an unpublished app: count the free rounds of the current cycle from the rounds themselves.
  const cycle: ReviewRound[] = [];
  for (const r of rounds) { cycle.push(r); if ((r.cycleNumber ?? 1) <= 1) break; }
  return { used: cycle.filter((r) => r.free !== false && r.trigger !== 'admin' && r.status !== 'failed').length, max: 2 };
}

// ---------- sections ----------
function heroHtml(data: ReportData, latest: ReviewRound | undefined, shown: ReviewRound | undefined, max: number) {
  const app = data.app;
  const tint = validTint(app?.tint);
  const blocking = shown?.counts?.blocking ?? 0;
  const human = shown?.counts?.needs_human ?? 0;
  const verdict = !shown ? '' : blocking > 0 ? T(blocking === 1 ? 'report.verdict.blocking.one' : 'report.verdict.blocking.other', { n: blocking })
    : (shown.overall ?? 0) < 70 ? T('report.verdict.low') : T('report.verdict.ready');
  const waiting = latest && latest !== shown && latest.status !== 'done'
    ? T(latest.status === 'awaiting_approval' ? 'report.waiting.awaiting' : latest.status === 'failed' ? 'report.waiting.failed' : latest.status === 'queued' ? 'report.waiting.queued' : 'report.waiting.running') : '';
  const when = (r: ReviewRound) => shortDate(lang(), r.finishedAt ?? r.createdAt ?? '');
  const meta = (r: ReviewRound) => (r.appVersion ? T('report.meta', { v: r.appVersion, date: when(r) }) : T('report.metaNoVersion', { date: when(r) }));
  const summary = shown ? pick(shown.summary) : '';
  return `<section class="rp-hero soft-card" aria-labelledby="rp-h"${tint ? ` style="--app-tint:${tint}"` : ''}>
    ${data.demo ? `<p class="rp-demo"><span class="i">${icon('lightbulb', 16)}</span>${esc(T('report.demo'))}</p>` : ''}
    <div class="rp-hero__id">${appIcon(app, 72)}<div class="rp-hero__t"><p class="eyebrow">${esc(T('report.eyebrow'))}</p><h1 id="rp-h" class="rp-hero__name">${esc(app?.name ?? T('report.yourApp'))}</h1></div></div>
    <div class="rp-hero__row">
      ${shown && typeof shown.overall === 'number' ? medal(shown.overall, T('report.round', { n: shown.cycleNumber ?? shown.number }) + ' · ' + when(shown)) : ''}
      <div class="rp-hero__st">${latest ? `<p class="cluster" style="--cluster:var(--space-2)">${roundPill(latest, max)}</p><p class="meta">${esc(meta(latest))}</p>` : ''}</div>
    </div>
    ${waiting ? `<p class="rp-wait"><span class="i">${icon(latest?.status === 'failed' ? 'octagon-alert' : latest?.status === 'awaiting_approval' ? 'user' : 'refresh-cw', 18)}</span><span>${esc(waiting)}${shown ? ` ${esc(T('report.lastDone', { n: shown.cycleNumber ?? shown.number }))}` : ''}</span></p>` : ''}
    ${verdict ? `<p class="rp-verdict rp-verdict--${blocking ? 'blocking' : 'ok'}"><span class="i">${icon(blocking ? 'octagon-alert' : 'circle-check', 20)}</span><span>${esc(verdict)}${human ? `<small>${esc(T('report.verdict.human'))}</small>` : ''}</span></p>` : ''}
    ${summary ? `<div class="rp-summary"><h2 class="eyebrow">${esc(T('report.summary'))}</h2><p>${esc(summary)}</p><p class="caption"><span class="i">${icon('bot', 14)}</span> ${esc(T('report.summaryBy'))}</p></div>` : ''}
  </section>`;
}

function evidenceHtml(r: ReviewRound, evs: ReviewEvidence[]) {
  const shots = evs.filter((e) => e.type === 'screenshot');
  const other = evs.filter((e) => e.type !== 'screenshot');
  const inv = r.inventory;
  const shotOf = (ref: string) => (r.screenshots ?? []).find((s) => s.name === ref);
  const thumbs = shots.map((e) => {
    const s = shotOf(e.ref);
    if (!s) return `<li class="rp-ev"><span class="i">${icon('image', 16)}</span><span>${esc(e.note)}</span></li>`;
    const cap = shotCaption(s);
    const ratio = s.width && s.height ? `${s.width}/${s.height}` : '9/16';
    return `<li class="rp-thumb"><button type="button" class="rp-thumb__btn" data-shot="${esc(shotUrl(s))}" data-cap="${esc(cap)}" data-note="${esc(e.note)}" aria-label="${esc(T('report.ev.open', { caption: cap }))}" style="--r:${ratio}"><img src="${esc(shotUrl(s))}" alt="" loading="lazy" decoding="async"></button><span class="rp-thumb__cap"><strong>${esc(cap)}</strong>${esc(e.note)}</span></li>`;
  }).join('');
  const rest = other.map((e) => {
    const ico = e.type === 'network' ? 'globe' : e.type === 'dom' ? 'code' : 'book-open';
    let snip = '';
    if (e.type === 'network' && inv) {
      const hosts = (inv.thirdPartyHosts ?? []).slice(0, 4).map((h) => `<li><code>${esc(h.host)}</code> · ${esc(h.count === 1 ? T('report.inv.request1') : T('report.inv.requests', { n: h.count }))}</li>`);
      const cookies = (inv.cookiesBeforeConsent ?? []).slice(0, 3).map((c) => `<li><span class="i">${icon('cookie', 14)}</span><code>${esc(c.name)}</code> · ${esc(c.domain)} · ${esc(c.days == null ? T('report.inv.session') : T('report.inv.days', { n: c.days }))}</li>`);
      if (hosts.length || cookies.length) snip = `<ul class="rp-snip" role="list">${hosts.join('')}${cookies.join('')}</ul>`;
    }
    return `<li class="rp-ev"><span class="i">${icon(ico, 16)}</span><span><strong>${esc(T(`report.ev.${e.type}` as Key))}</strong> ${esc(e.note)}${snip}</span></li>`;
  }).join('');
  return `${thumbs ? `<ul class="rp-thumbs" role="list">${thumbs}</ul>` : ''}${rest ? `<ul class="rp-evs" role="list">${rest}</ul>` : ''}`;
}

function itemHtml(r: ReviewRound, x: ReviewResult) {
  const c = controls[x.id];
  const ruleText = lang() === 'en' && c?.we ? c.we : c?.w;
  const rule = ruleText ? `<div><h4 class="rp-item__h">${esc(T('report.item.rule'))}</h4><div class="rp-item__rule">${miniMarkdown(ruleText)}</div></div>` : '';
  const conf = x.outcome === 'needs_human' ? '' : `<span class="rp-conf rp-conf--${confidenceLevel(x.confidence)}" title="${Math.round(x.confidence * 100)}%"><span class="rp-conf__dots" aria-hidden="true"><i></i><i></i><i></i></span>${esc(T('report.item.conf', { level: T(`report.item.conf.${confidenceLevel(x.confidence)}` as Key) }))}</span>`;
  return `<li><details class="rp-item finding finding--${x.outcome === 'needs_human' ? 'human' : x.outcome}" data-area="${esc(x.area)}" data-outcome="${x.outcome}"${x.outcome === 'blocking' ? ' open' : ''}>
    <summary><span class="i finding__ico">${icon(OUTCOME_ICON[x.outcome], 20)}</span><span class="rp-item__t"><span class="finding__title">${esc(titleOf(x.id))}</span><span class="rp-item__tags">${badge(OUTCOME_BADGE[x.outcome], esc(outcomeName(x.outcome)))}<span class="caption">${esc(areaName(x.area))}</span></span></span><span class="i rp-item__chev">${icon('chevron-down', 20)}</span></summary>
    <div class="finding__body rp-item__body">
      <div><h4 class="rp-item__h">${esc(T('report.item.seen'))}</h4><p>${esc(pick(x.rationale))}</p></div>
      ${x.outcome !== 'needs_human' ? `<div><h4 class="rp-item__h">${esc(T('report.item.why'))}</h4><p>${esc(T(`rarea.${x.area}.why` as Key))}</p></div>` : ''}
      ${rule}
      ${x.evidence?.length ? `<div><h4 class="rp-item__h">${esc(T('report.item.evidence'))}</h4>${evidenceHtml(r, x.evidence)}</div>` : ''}
      <p class="rp-item__foot">${conf}<span class="caption">${esc(T('report.item.code', { id: x.id }))}</span></p>
    </div></details></li>`;
}

function fixHtml(r: ReviewRound) {
  const items = (r.results ?? []).filter((x) => FIX.includes(x.outcome))
    .sort((a, b) => FIX.indexOf(a.outcome) - FIX.indexOf(b.outcome) || REVIEW_AREAS.indexOf(a.area as never) - REVIEW_AREAS.indexOf(b.area as never));
  const human = items.filter((x) => x.outcome === 'needs_human');
  const areas = REVIEW_AREAS.filter((a) => items.some((x) => x.area === a));
  const outcomes = FIX.filter((o) => items.some((x) => x.outcome === o));
  const opt = (v: string, label: string) => `<option value="${v}">${esc(label)}</option>`;
  return `<section class="soft-card rp-fix" aria-labelledby="fix-h">
    <h2 id="fix-h" class="rp-sec-h">${esc(T('report.fix.h'))}</h2>
    <p class="meta">${esc(T('report.fix.sub'))}</p>
    ${items.length ? `<div class="rp-filters">
      <div class="field"><label for="f-area">${esc(T('report.filter.area'))}</label><select id="f-area" data-f="area">${opt('', T('report.filter.allAreas'))}${areas.map((a) => opt(a, areaName(a))).join('')}</select></div>
      <div class="field"><label for="f-out">${esc(T('report.filter.outcome'))}</label><select id="f-out" data-f="outcome">${opt('', T('report.filter.allOutcomes'))}${outcomes.map((o) => opt(o, outcomeName(o))).join('')}</select></div>
    </div>
    <p class="caption rp-count" aria-live="polite" data-count></p>` : ''}
    ${items.length ? `<ul class="rp-items" role="list" data-items>${items.map((x) => itemHtml(r, x)).join('')}</ul>` : ''}
    <div class="rp-none" data-none ${items.length ? 'hidden' : ''}><p class="lead">${esc(T('report.fix.none'))}</p>${items.length ? `<button type="button" class="btn btn--secondary btn--sm" data-reset>${esc(T('report.fix.reset'))}</button>` : ''}</div>
    ${human.length ? `<p class="rp-human" data-human-note><span class="i">${icon('user', 18)}</span><span>${esc(T('report.next.human'))} <button type="button" class="link-btn" data-show-human>${esc(outcomeName('needs_human'))} · ${nf().format(human.length)}</button></span></p>` : ''}
  </section>`;
}

function goodHtml(r: ReviewRound) {
  const pass = (r.results ?? []).filter((x) => x.outcome === 'pass');
  if (!pass.length) return '';
  const groups = REVIEW_AREAS.map((a) => ({ a, xs: pass.filter((x) => x.area === a) })).filter((g) => g.xs.length);
  const generic = new Set(['Nessun problema osservato.', 'No issues observed.']);
  return `<section class="soft-card rp-good" aria-labelledby="good-h">
    <h2 id="good-h" class="rp-sec-h">${esc(T('report.good.h'))}</h2>
    <p class="meta">${esc(T('report.good.sub', { n: nf().format(pass.length) }))}</p>
    <ul class="rp-groups" role="list">${groups.map((g) => `<li><details class="rp-group"><summary><span class="i rp-group__ok">${icon('circle-check', 18)}</span><span class="rp-group__t">${esc(areaName(g.a))}</span><span class="rp-group__n tabular">${nf().format(g.xs.length)}</span><span class="i rp-item__chev">${icon('chevron-down', 18)}</span></summary>
      <ul class="rp-passlist" role="list">${g.xs.map((x) => { const why = pick(x.rationale); return `<li><span class="rp-passlist__t">${esc(titleOf(x.id))}</span>${why && !generic.has(why) ? `<span class="meta">${esc(why)}</span>` : ''}</li>`; }).join('')}</ul></details></li>`).join('')}</ul>
  </section>`;
}

function invHtml(r: ReviewRound) {
  const inv = r.inventory;
  if (!inv) return '';
  const yes = (b?: boolean | null) => (b == null ? '–' : T(b ? 'report.inv.yes' : 'report.inv.no'));
  const state = (ok: boolean | null) => `<span class="i rp-inv__st rp-inv__st--${ok == null ? 'na' : ok ? 'ok' : 'ko'}">${icon(ok == null ? 'check' : ok ? 'circle-check' : 'triangle-alert', 18)}</span>`;
  const hosts = inv.thirdPartyHosts ?? [];
  const cookies = inv.cookiesBeforeConsent ?? [];
  const b = inv.cookieBanner;
  const keys = [...(inv.storageKeys?.local ?? []), ...(inv.storageKeys?.session ?? [])];
  const tile = (ico: string, title: string, ok: boolean | null, body: string) => `<li class="rp-inv__i"><div class="rp-inv__h"><span class="i rp-inv__ico">${icon(ico, 18)}</span><h3>${esc(title)}</h3>${state(ok)}</div>${body}</li>`;
  return `<section class="soft-card rp-inv" aria-labelledby="inv-h">
    <h2 id="inv-h" class="rp-sec-h">${esc(T('report.inv.h'))}</h2>
    <p class="meta">${esc(T('report.inv.sub'))}</p>
    <ul class="rp-inv__grid" role="list">
      ${tile('globe', T('report.inv.hosts'), null, hosts.length ? `<ul class="rp-snip" role="list">${hosts.map((h) => `<li><code>${esc(h.host)}</code> · ${esc(h.count === 1 ? T('report.inv.request1') : T('report.inv.requests', { n: h.count }))}</li>`).join('')}</ul>` : `<p class="meta">${esc(T('report.inv.hostsNone'))}</p>`)}
      ${tile('cookie', T('report.inv.cookies'), cookies.length === 0, cookies.length ? `<ul class="rp-snip" role="list">${cookies.map((c) => `<li><code>${esc(c.name)}</code> · ${esc(c.domain)} · ${esc(c.days == null ? T('report.inv.session') : T('report.inv.days', { n: c.days }))}</li>`).join('')}</ul>` : `<p class="meta">${esc(T('report.inv.cookiesNone'))}</p>`)}
      ${tile('shield-check', T('report.inv.banner'), b?.detected ? Boolean(b.hasReject) : null, b?.detected
        ? `<p class="rp-inv__big">${esc(T('report.inv.bannerYes'))}${b.vendor ? ` · ${esc(b.vendor)}` : ''}</p><dl class="rp-inv__dl"><div><dt>${esc(T('report.inv.bannerReject'))}</dt><dd>${esc(yes(b.hasReject))}</dd></div><div><dt>${esc(T('report.inv.bannerAccept'))}</dt><dd>${esc(yes(b.hasAccept))}</dd></div>${b.bannerAfterReload != null ? `<div><dt>${esc(T('report.inv.bannerReload'))}</dt><dd>${esc(yes(!b.bannerAfterReload))}</dd></div>` : ''}</dl>`
        : `<p class="rp-inv__big">${esc(T('report.inv.bannerNo'))}</p>`)}
      ${tile('cloud-off', T('report.inv.offline'), inv.offline ? inv.offline.works : null, `<p class="rp-inv__big">${esc(T(inv.offline ? (inv.offline.works ? 'report.inv.offlineYes' : 'report.inv.offlineNo') : 'report.inv.offlineUnknown'))}</p>`)}
      ${tile('terminal', T('report.inv.console'), (inv.consoleErrors ?? 0) === 0, `<p class="rp-inv__big tabular">${nf().format(inv.consoleErrors ?? 0)}</p>`)}
      ${tile('database', T('report.inv.storage'), null, keys.length ? `<p class="meta">${esc(T('report.inv.storageKeys', { n: keys.length }))}</p><p class="rp-keys">${keys.slice(0, 8).map((k) => `<code>${esc(k)}</code>`).join(' ')}</p>` : `<p class="meta">0</p>`)}
    </ul>
  </section>`;
}

function rulesHtml(data: ReportData, used: number, max: number, shown?: ReviewRound) {
  const left = Math.max(0, max - used);
  const pips = Array.from({ length: max }, (_, i) => `<span class="rp-pip${i < used ? ' is-used' : ''}"></span>`).join('');
  const appLink = data.app?.published && data.app.slug ? `<a class="btn btn--secondary" href="${route(`app/${encodeURIComponent(data.app.slug)}/`)}">${esc(T('report.next.app'))}</a>` : '';
  return `<section class="soft-card rp-rules" aria-labelledby="rules-h">
      <h2 id="rules-h" class="rp-sec-h">${esc(T('report.rules.h'))}</h2>
      <ul class="rp-rules__list" role="list"><li>${esc(T('report.rules.free'))}</li><li>${esc(T('report.rules.third'))}</li><li>${esc(T('report.rules.reset'))}</li></ul>
      <div class="rp-used"><span class="rp-pips" aria-hidden="true">${pips}</span><p><strong>${esc(T('report.rules.used', { used, max }))}</strong><br><span class="meta">${esc(left === 0 ? T('report.rules.left0') : left === 1 ? T('report.rules.left', { n: left }) : T('report.rules.leftN', { n: left }))}</span></p></div>
    </section>
    <section class="soft-card rp-next" aria-labelledby="next-h">
      <h2 id="next-h" class="rp-sec-h">${esc(T('report.next.h'))}</h2>
      <ol class="rp-steps" role="list">
        ${shown && ((shown.counts?.blocking ?? 0) + (shown.counts?.improve ?? 0)) > 0 ? `<li>${esc(T('report.next.fix'))}</li>` : ''}
        <li>${esc(T('report.next.version'))}</li>
        ${shown?.counts?.needs_human ? `<li>${esc(T('report.next.human'))}</li>` : ''}
      </ol>
      <div class="rp-ai"><span class="i">${icon('bot', 20)}</span><p>${esc(T('report.next.ai'))} <q class="rp-ai__q">${esc(T('report.next.aiQuote').replace(/^[«"“]|[»"”]$/g, ''))}</q></p></div>
      <p class="cluster"><a class="btn btn--primary" href="${route('developers/')}#how-we-score">${esc(T('report.next.guide'))}</a>${appLink}</p>
    </section>`;
}

// ---------- states ----------
function stateHtml(kind: 'nf' | 'err' | 'empty', data?: ReportData) {
  const title = T(`report.${kind}.title` as Key);
  const body = T(`report.${kind}.body` as Key);
  const actions = kind === 'err'
    ? `<button type="button" class="btn btn--primary" data-retry>${esc(T('common.retry'))}</button><a class="btn btn--secondary" href="${route('developers/')}">${esc(T('report.next.guide'))}</a>`
    : `<a class="btn btn--primary" href="${route('developers/')}">${esc(T('report.next.guide'))}</a><a class="btn btn--secondary" href="${route()}">${esc(T('common.home'))}</a>`;
  return `${data?.app ? `<p class="rp-mini">${appIcon(data.app, 40)}<span>${esc(data.app.name)}</span></p>` : ''}
    <div class="empty empty--big"><div class="empty__art" aria-hidden="true"><span class="ghost-squircle"></span><span class="ghost-squircle rp-q">${kind === 'empty' ? '…' : '?'}</span><span class="ghost-squircle"></span></div>
    <h1 class="empty__title">${esc(title)}</h1><p class="lead">${esc(body)}</p><div class="cluster" style="justify-content:center">${actions}</div></div>`;
}

// ---------- render ----------
function render(data: ReportData) {
  const rounds = sortRounds(data.rounds);
  const latest = rounds[0];
  const shown = rounds.find((r) => r.status === 'done' && r.results?.length);
  const { used, max } = freeRounds(data, rounds);
  document.title = `${T('report.metaTitle', { name: data.app?.name ?? T('report.yourApp') })} · APPerò`;
  root.removeAttribute('aria-busy');
  if (!latest) { root.innerHTML = stateHtml('empty', data) + `<div class="rp-grid">${rulesHtml(data, used, max)}</div>`; return; }
  const trend = trendChart(rounds);
  root.innerHTML = `${heroHtml(data, latest, shown, max)}
    ${shown ? `<div class="rp-grid rp-charts">
      <section class="soft-card">${outcomesChart(shown)}</section>
      <section class="soft-card">${areasChart(shown)}</section>
      ${trend ? `<section class="soft-card rp-span">${trend}</section>` : ''}
    </div>
    ${fixHtml(shown)}
    <div class="rp-grid">${goodHtml(shown)}${invHtml(shown)}</div>` : ''}
    <div class="rp-grid">${rulesHtml(data, used, max, shown)}</div>`;
  const tr = $<HTMLElement>('[data-trend]', root);
  if (tr) {
    drawTrend(tr, rounds);
    let w = tr.clientWidth;
    new ResizeObserver(() => { if (Math.abs(tr.clientWidth - w) > 4) { w = tr.clientWidth; drawTrend(tr, rounds); } }).observe(tr);
  }
  bindTips(root);
  bindFilters();
  bindLightbox();
}

function bindFilters() {
  const items = $$<HTMLElement>('[data-items] > li', root);
  if (!items.length) return;
  const fa = $<HTMLSelectElement>('[data-f="area"]', root)!;
  const fo = $<HTMLSelectElement>('[data-f="outcome"]', root)!;
  const count = $('[data-count]', root)!;
  const none = $('[data-none]', root)!;
  const apply = () => {
    let n = 0;
    for (const li of items) {
      const d = li.firstElementChild as HTMLElement;
      const o = d.dataset.outcome!;
      const show = (!fa.value || d.dataset.area === fa.value) && (fo.value ? o === fo.value : o !== 'needs_human');
      li.hidden = !show;
      if (show) n++;
    }
    count.textContent = n === 1 ? T('report.filter.count1') : T('report.filter.count', { n });
    none.hidden = n > 0;
    const p = $('p.lead', none);
    if (p) p.textContent = T(fa.value || fo.value ? 'report.fix.noneFiltered' : 'report.fix.none');
    $<HTMLButtonElement>('[data-reset]', none)!.hidden = !(fa.value || fo.value);
  };
  fa.addEventListener('change', apply);
  fo.addEventListener('change', apply);
  $('[data-reset]', root)?.addEventListener('click', () => { fa.value = ''; fo.value = ''; apply(); fa.focus(); });
  $('[data-show-human]', root)?.addEventListener('click', () => { fa.value = ''; fo.value = 'needs_human'; apply(); fo.focus(); fo.scrollIntoView({ block: 'center' }); });
  apply();
}

function bindLightbox() {
  const dlg = $<HTMLDialogElement>('#rp-lightbox');
  if (!dlg) return;
  const img = $<HTMLImageElement>('.rp-lb__img', dlg)!;
  const cap = $('.rp-lb__cap', dlg)!;
  let opener: HTMLElement | null = null;
  for (const b of $$<HTMLButtonElement>('[data-shot]', root)) {
    b.addEventListener('click', () => {
      opener = b;
      img.src = b.dataset.shot!;
      img.alt = b.dataset.cap ?? '';
      cap.replaceChildren(Object.assign(document.createElement('strong'), { textContent: b.dataset.cap ?? '' }), document.createTextNode(` ${b.dataset.note ?? ''}`));
      dlg.showModal();
    });
  }
  if (dlg.dataset.bound) return;
  dlg.dataset.bound = '1';
  $('[data-lb-close]', dlg)?.addEventListener('click', () => dlg.close());
  dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
  dlg.addEventListener('close', () => opener?.focus());
}

async function boot() {
  if (!appId) { root.removeAttribute('aria-busy'); root.innerHTML = stateHtml('nf'); return; }
  try {
    render(await loadReport(appId, known));
  } catch (e) {
    root.removeAttribute('aria-busy');
    if (e instanceof NotFound) { root.innerHTML = stateHtml('nf'); return; }
    console.error(e);
    root.innerHTML = stateHtml('err');
    $('[data-retry]', root)?.addEventListener('click', () => { root.setAttribute('aria-busy', 'true'); void boot(); });
  }
}
void boot();

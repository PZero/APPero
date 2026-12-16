// Review panel (admin / reviewer custom claims). Client only, noindex.
import { watchSession, type Session } from './session';
import { createStore, type AdminStore } from './admin-data';
import { showToast } from './toast';
import { $, $$, T, esc, lang, route, safeUrl } from './dom';
import { icon } from '../lib/icons';
import { bandColor, bandLabel, bandOf, scoreAria } from '../lib/score';
import { domainOf, miniMarkdown, pickLocalized, relativeDate, shortDate } from '../lib/format';
import type { Key } from '../i18n';
import type { AppDoc, AppStatus, Check, Finding, FindingLevel, ReviewRound } from '../data/types';

const root = $('#admin-root')!;
const DEMO = import.meta.env.PUBLIC_DEMO_ADMIN === 'true';
const TABS: AppStatus[] = ['in_review', 'checking', 'rejected', 'published', 'suspended', 'discovered'];
const LEVELS: FindingLevel[] = ['blocking', 'improve', 'tip'];
const LEVEL_ICON: Record<FindingLevel, string> = { blocking: 'octagon-alert', improve: 'triangle-alert', tip: 'lightbulb' };
const STATUS_VARIANT: Record<string, string> = { checking: 'info', in_review: 'warning', published: 'success', rejected: 'danger', suspended: 'danger' };

let store: AdminStore;
let session: Session;
let apps: AppDoc[] = [];
let tab: AppStatus = 'in_review';
let selected: string | null = null;
const wide = window.matchMedia('(min-width: 64rem)');

// ---------- helpers ----------
const counts = (a: AppDoc, c: Check | null) => {
  const out: Record<FindingLevel, number> = { blocking: 0, improve: 0, tip: 0 };
  for (const f of c?.findings ?? []) out[f.level]++;
  if (!c) out.blocking = a.quality?.blocking ?? 0;
  return out;
};
const blockingOf = (a: AppDoc, c: Check | null) => counts(a, c).blocking;
const timeOf = (a: AppDoc) => a.release?.publishedAt ?? a.updatedAt ?? '';
const checkCache = new Map<string, Check | null>();
const roundCache = new Map<string, ReviewRound[]>();
const awaiting = (a: AppDoc) => { const r = roundCache.get(a.id)?.[0]; return r?.status === 'awaiting_approval' && !r.approval; };

function sortFor(status: AppStatus, list: AppDoc[]) {
  return [...list].sort((x, y) => (status === 'in_review' ? timeOf(x).localeCompare(timeOf(y)) : timeOf(y).localeCompare(timeOf(x))));
}
const inTab = (s: AppStatus) => sortFor(s, apps.filter((a) => a.status === s));

function badge(variant: string, text: string) {
  return `<span class="badge${variant && variant !== 'neutral' ? ` badge--${variant}` : ''}">${esc(text)}</span>`;
}
const statusBadge = (s: string) => badge(STATUS_VARIANT[s] ?? 'neutral', T(`status.${s}` as Key));

function scoreBadge(score: number | undefined) {
  if (score == null || Number.isNaN(score)) return `<span class="score-badge">${esc(T('admin.noScore'))}</span>`;
  return `<span class="score-badge" role="img" aria-label="${esc(scoreAria(lang(), score))}" style="color:var(--color-text)"><span class="i" style="color:${bandColor(bandOf(score))}">${icon('circle-check', 14, 2.25)}</span><span aria-hidden="true">${score}</span></span>`;
}

function iconImg(a: AppDoc, size: number) {
  const l = a.listing;
  return `<img class="app-icon" src="${safeUrl(l.iconUrl)}" width="${size}" height="${size}" alt="" style="--icon-size:${size}px" data-initial="${esc(l.name.charAt(0).toUpperCase())}" loading="lazy">`;
}

function countsHtml(c: Record<FindingLevel, number>) {
  const parts = LEVELS.filter((l) => c[l] > 0 || l === 'blocking').map((l) => `<span class="rcount rcount--${c[l] ? l : 'none'}"><span class="i">${icon(LEVEL_ICON[l], 14)}</span>${c[l]} ${esc(c[l] === 1 && l !== 'improve' ? T(`level.${l}` as Key).toLowerCase() : T(`level.${l}.n` as Key))}</span>`);
  return `<span class="rcounts">${parts.slice(0, 2).join('')}</span>`;
}

function ringHtml(score: number, size = 72) {
  const stroke = size / 12, r = (size - stroke) / 2, c = 2 * Math.PI * r;
  const off = c * (1 - Math.max(0, Math.min(100, score)) / 100);
  return `<span class="ring" style="--ring-size:${size}px;--ring-c:${c.toFixed(2)}" role="img" aria-label="${esc(scoreAria(lang(), score))}">
  <svg viewBox="0 0 ${size} ${size}" aria-hidden="true"><circle class="ring__track" cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke-width="${stroke}"/><circle class="ring__arc" cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="${bandColor(bandOf(score))}" stroke-width="${stroke}" stroke-dasharray="${c.toFixed(2)}" stroke-dashoffset="${off.toFixed(2)}"/></svg>
  <span class="ring__value" aria-hidden="true"><span class="ring__num">${score}</span><span class="ring__of">${esc(T('score.of'))}</span></span></span>`;
}

function areaBar(area: string, score: number) {
  const name = T(`area.${area}` as Key);
  return `<div class="area-bar" style="--bar-color:${bandColor(bandOf(score))}"><span class="area-bar__name" aria-hidden="true">${esc(name)}</span><meter min="0" max="100" low="70" high="90" optimum="100" value="${score}" aria-label="${esc(name)}">${score}</meter><span class="area-bar__value">${score}</span></div>`;
}

// Findings link the raw kit (APPERO.md#…): people get the rendered guide on the developers page instead.
const GUIDE_ANCHOR: Record<string, string> = { url: 'step-1-hosting-over-https', manifest: 'step-2-web-app-manifest', icons: '6-apperojson', screenshots: '6-apperojson', description: '6-apperojson', languages: '6-apperojson' };
function docsHref(u: string) {
  const m = /\/APPERO\.md(?:#([\w-]+))?$/i.exec(u);
  if (!m) return safeUrl(u);
  return `${route('developers/')}#${GUIDE_ANCHOR[m[1] ?? ''] ?? 'guide'}`;
}

function findingCard(f: Finding) {
  const lvl = f.level;
  return `<details class="finding finding--${lvl}" ${lvl === 'blocking' ? 'open' : ''}>
  <summary><span class="i finding__ico">${icon(LEVEL_ICON[lvl], 20)}</span>${badge(lvl === 'blocking' ? 'danger' : lvl === 'improve' ? 'warning' : 'info', T(`level.${lvl}` as Key))}<span class="finding__title">${esc(f.title)}</span><span class="caption">${esc(T(`area.${f.area}` as Key))}</span></summary>
  <div class="finding__body">
    <div><h5>${esc(T('finding.why'))}</h5><p>${esc(f.why)}</p></div>
    ${f.evidence ? `<div><h5>${esc(T('finding.evidence'))}</h5><pre>${esc(f.evidence)}</pre></div>` : ''}
    <div><h5>${esc(T('finding.fix'))}</h5><div class="prose">${miniMarkdown(f.fix ?? '')}</div></div>
    <p class="cluster">${f.docsUrl ? `<a href="${docsHref(f.docsUrl)}" target="_blank" rel="noopener">${esc(T('finding.docs'))}<span class="visually-hidden"> ${esc(T('common.external'))}</span><span class="i">${icon('arrow-up-right', 14)}</span></a>` : ''}<span class="caption">${esc(T('finding.ruleId'))} <code class="finding__id">${esc(f.id)}</code></span></p>
  </div></details>`;
}

// ---------- routing ----------
function readUrl() {
  const q = new URLSearchParams(location.search);
  const t = q.get('tab') as AppStatus | null;
  tab = t && TABS.includes(t) ? t : 'in_review';
  selected = q.get('app');
}
function go(next: { tab?: AppStatus; app?: string | null }, replace = false) {
  const q = new URLSearchParams();
  const tb = next.tab ?? tab;
  if (tb !== 'in_review') q.set('tab', tb);
  const ap = next.app === undefined ? selected : next.app;
  if (ap) q.set('app', ap);
  const url = location.pathname + (q.size ? `?${q}` : '');
  replace ? history.replaceState(null, '', url) : history.pushState(null, '', url);
  readUrl();
  render();
}
window.addEventListener('popstate', () => { readUrl(); render(); });
wide.addEventListener('change', () => render());

// ---------- rendering ----------
function rowHtml(a: AppDoc) {
  const c = checkCache.get(a.id) ?? null;
  const sel = a.id === selected;
  const q = new URLSearchParams(); if (tab !== 'in_review') q.set('tab', tab); q.set('app', a.id);
  return `<li role="presentation"><a class="rrow link-plain" href="?${q}" data-id="${esc(a.id)}" role="option" aria-selected="${sel}" ${sel ? 'aria-current="true"' : ''}>
    ${iconImg(a, 40)}
    <span class="rrow__t"><span class="rrow__name">${esc(a.listing.name)}</span><span class="meta">${esc(store.orgName(a.orgId))} · ${esc(T('admin.release', { tag: a.release?.tag ?? '-', when: relativeDate(lang(), timeOf(a)) }))}</span>
      <span class="rrow__tags">${scoreBadge(a.quality?.score)}${countsHtml(counts(a, c))}${awaiting(a) ? badge('warning', T('admin.ai.needs')) : ''}</span></span></a></li>`;
}

function listHtml() {
  const list = inTab(tab);
  if (!list.length) return `<div class="empty" style="padding-block:var(--space-6)"><p class="lead">${esc(T(tab === 'in_review' ? 'admin.empty.in_review' : 'admin.empty.other'))}</p></div>`;
  return `<ul role="listbox" aria-label="${esc(T('admin.queue'))}" class="rlist" data-list>${list.map(rowHtml).join('')}</ul>`;
}

function render() {
  root.removeAttribute('aria-busy');
  const app = selected ? apps.find((a) => a.id === selected) : undefined;
  const mode = wide.matches ? 'both' : app ? 'detail' : 'list';
  const tabsHtml = TABS.map((s) => {
    const n = apps.filter((a) => a.status === s).length;
    const label = T(`admin.tab.${s}` as Key);
    return `<button type="button" class="stab${n ? '' : ' stab--zero'}" role="tab" id="t-${s}" aria-selected="${s === tab}" aria-controls="adm-panel" tabindex="${s === tab ? 0 : -1}" data-tab="${s}" aria-label="${esc(`${label}: ${n}`)}"><span class="stab__n tabular" aria-hidden="true">${n}</span><span class="stab__l" aria-hidden="true">${esc(label)}</span></button>`;
  }).join('');
  const showList = mode !== 'detail';
  root.innerHTML = `
    ${DEMO ? `<p class="alert" style="background:var(--color-info-soft);color:var(--color-info);margin-bottom:var(--space-3)">${esc(T('admin.demo'))}</p>` : ''}
    ${mode === 'detail' ? '' : `<h1>${esc(T('admin.title'))}</h1>`}
    ${showList ? `<div class="stabs" role="tablist" aria-label="${esc(T('admin.statusNav'))}">${tabsHtml}</div>` : ''}
    <div class="adm adm--${mode}">
      ${showList ? `<div class="adm__list" role="tabpanel" id="adm-panel" aria-labelledby="t-${tab}" tabindex="-1">${listHtml()}</div>` : ''}
      ${mode !== 'list' ? `<div class="adm__detail">${app ? detailHtml(app) : `<p class="meta">${esc(T('admin.selectHint'))}</p>`}</div>` : ''}
    </div>`;
  bind(app);
}

function previewHtml(a: AppDoc) {
  const l = a.listing;
  const langs = ['it', 'en'] as const;
  const names: Record<string, string> = { it: 'Italiano', en: 'English' };
  const col = (code: 'it' | 'en') => {
    const sub = l.subtitle?.[code], desc = l.description?.[code];
    const miss = (v?: string) => (v ? '' : `<span class="badge badge--warning">${esc(T('admin.missingLang', { lang: names[code] }))}</span>`);
    return `<div class="pv__col" lang="${code}"><p class="eyebrow">${names[code]}</p>
      <p class="pv__sub">${sub ? esc(sub) : miss(sub)}</p>
      <div class="prose pv__desc">${desc ? miniMarkdown(desc) : miss(desc)}</div></div>`;
  };
  const shots = (l.screenshots ?? []).map((s, i) => `<figure class="shot" data-form="${s.formFactor}" style="--shot-ratio:${s.width}/${s.height};--shot-h:${s.formFactor === 'wide' ? 140 : 220}px"><img src="${safeUrl(s.url)}" width="${s.width}" height="${s.height}" alt="${esc(T('app.screenshotAlt', { name: l.name, i: i + 1, n: l.screenshots.length }))}" loading="lazy"></figure>`).join('');
  const note = a.review?.publicNote;
  return `<div class="pv">
    <div style="display:flex;gap:var(--space-3);align-items:center">${iconImg(a, 64)}<div><p class="h4">${esc(l.name)}</p><p class="meta">${esc(store.orgName(a.orgId))}</p></div></div>
    <div class="pv__cols">${langs.map(col).join('')}</div>
    ${shots ? `<div class="shot-rail" style="margin-inline:0;padding-inline:0">${shots}</div>` : ''}
    ${note ? `<p class="meta">${esc(T('app.curator'))}: ${esc(pickLocalized(lang(), note).text)}</p>` : ''}
  </div>`;
}

function detailHtml(a: AppDoc) {
  const c = checkCache.get(a.id) ?? null;
  const l = a.listing;
  const cnt = counts(a, c);
  const blocking = blockingOf(a, c);
  const groups = LEVELS.map((lv) => ({ lv, items: (c?.findings ?? []).filter((f) => f.level === lv) })).filter((g) => g.items.length);
  const areas = c ? Object.entries(c.areas ?? {}) : [];
  const draft = JSON.parse(sessionStorage.getItem(`appero.draft.${a.id}`) ?? '{}') as { notes?: string; it?: string; en?: string };
  const canDecide = a.status === 'in_review';
  const canModerate = session.admin && (a.status === 'published' || a.status === 'suspended');
  const webOrigin = (x: AppDoc) => (x.source?.type === 'web' ? x.source.origin : new URL(x.url).origin);
  const link = (href: string, text: string) => `<a href="${safeUrl(href)}" target="_blank" rel="noopener">${esc(text)}<span class="visually-hidden"> ${esc(T('common.external'))}</span><span class="i">${icon('arrow-up-right', 14)}</span></a>`;
  return `<article class="stack" style="--stack:var(--space-6)" aria-labelledby="d-h">
    ${wide.matches ? '' : `<p><button type="button" class="btn btn--ghost btn--sm" data-back>${icon('chevron-left', 20)}<span class="btn__label">${esc(T('admin.back'))}</span></button></p>`}
    <header style="display:flex;gap:var(--space-4);align-items:center">${iconImg(a, 64)}
      <div style="min-inline-size:0"><h1 id="d-h" class="h2" style="font-size:var(--text-2xl)">${esc(l.name)}</h1>
        <p class="meta">${esc(store.orgName(a.orgId))} · ${esc(T('admin.release', { tag: a.release?.tag ?? '-', when: relativeDate(lang(), timeOf(a)) }))}</p>
        <p class="cluster" style="margin-top:var(--space-1)">${statusBadge(a.status)}${link(a.url, domainOf(a.url))}${a.repo?.url ? link(a.repo.url, `${a.repo.owner}/${a.repo.name}`) : `<span class="tag tag--glass">${esc(T('admin.entranceWeb'))}</span>${link(webOrigin(a), domainOf(webOrigin(a)))}`}</p></div>
    </header>
    <section class="stack" aria-labelledby="ck-h"><h2 id="ck-h" class="h4">${esc(T('admin.checks'))}</h2>
      ${c ? `<div style="display:flex;gap:var(--space-4);align-items:center">${ringHtml(c.score)}<div><p class="h4">${esc(bandLabel(lang(), c.score))}</p><p class="caption">${esc(T('admin.rules', { rules: c.rulesVersion, date: shortDate(lang(), c.finishedAt) }))}</p></div></div>
        <div style="display:grid;gap:var(--space-3)">${areas.map(([id, v]) => areaBar(id, v.score)).join('')}</div>` : `<p class="meta">${esc(T('admin.noScore'))}</p>`}
    </section>
    ${aiHtml(a)}
    <section class="stack" aria-labelledby="fn-h"><h2 id="fn-h" class="h4">${esc(T('admin.findings'))}</h2>
      ${groups.length ? groups.map((g) => `<div class="stack" style="--stack:var(--space-2)"><h3 class="eyebrow">${esc(T(`level.${g.lv}` as Key))} · ${g.items.length}</h3>${g.items.map(findingCard).join('')}</div>`).join('') : `<p class="meta">${esc(T('finding.none'))}</p>`}
    </section>
    <section class="stack" aria-labelledby="pv-h"><h2 id="pv-h" class="h4">${esc(T('admin.preview'))}</h2>${previewHtml(a)}</section>
    ${canDecide ? `<section class="dec stack" aria-labelledby="dc-h" style="--stack:var(--space-4)"><h2 id="dc-h" class="h4">${esc(T('admin.decision'))}</h2>
      <div class="field"><label for="dn">${esc(T('admin.notes'))}</label>
        <p class="field__err" id="dn-e" role="alert" hidden>${esc(T('admin.notesRequired'))}</p>
        <textarea id="dn" rows="4" maxlength="1000" aria-describedby="dn-e dn-h dn-c" placeholder="${esc(T('admin.notePlaceholder'))}">${esc(draft.notes ?? '')}</textarea>
        <div style="display:flex;justify-content:space-between"><span class="field__help" id="dn-h">${esc(T('admin.notesHelp'))}</span><span class="field__help tabular" id="dn-c">${esc(T('admin.chars', { n: (draft.notes ?? '').length }))}</span></div>
</div>
      <div class="field"><span class="label">${esc(T('admin.publicNote'))}</span><span class="field__help">${esc(T('admin.publicNoteHelp'))}</span>
        <label class="caption" for="pn-it">Italiano</label><textarea id="pn-it" rows="2" maxlength="300">${esc(draft.it ?? '')}</textarea>
        <label class="caption" for="pn-en">English</label><textarea id="pn-en" rows="2" maxlength="300">${esc(draft.en ?? '')}</textarea></div>
      ${blocking > 0 ? `<p class="field__err" id="blk">${esc(T('admin.blockingExplain'))}</p>` : ''}
      <div class="dec__actions"><button type="button" class="btn btn--danger" data-reject>${esc(T('admin.reject'))}</button>
        <button type="button" class="btn btn--primary" data-approve ${blocking > 0 ? 'aria-disabled="true" aria-describedby="blk"' : ''}>${esc(T('admin.approve'))}</button></div>
    </section>` : `<p class="meta">${esc(a.review ? T('admin.decided', { decision: T(`admin.decision.${a.review.decision}` as Key) }) : T('admin.onlyInReview'))}</p>`}
    ${canModerate ? `<section class="stack" aria-labelledby="mod-h"><h2 id="mod-h" class="h4">${esc(T('admin.moderation'))}</h2>
      ${a.status === 'published' ? `<button type="button" class="btn btn--danger" data-suspend>${esc(T('admin.suspend'))}</button>` : `<button type="button" class="btn btn--secondary" data-republish>${esc(T('admin.publishAgain'))}</button>`}</section>` : ''}
  </article>`;
}

// AI reviewer: latest round, free rounds used, approval of the paid rounds, link to the public report.
function aiHtml(a: AppDoc) {
  const rounds = roundCache.get(a.id) ?? [];
  const latest = rounds[0];
  const done = rounds.find((r) => r.status === 'done' && typeof r.overall === 'number');
  const rr = a.reviewRounds;
  const head = `<h2 id="ai-h" class="h4">${esc(T('admin.ai.h'))}</h2>`;
  if (!latest) return `<section class="stack" aria-labelledby="ai-h">${head}<p class="meta">${esc(T('admin.ai.none'))}</p></section>`;
  const n = latest.cycleNumber ?? latest.number;
  const st = latest.status === 'awaiting_approval' ? (latest.approval ? ['info', 'report.st.approved'] : ['warning', 'report.st.awaiting_approval'])
    : latest.status === 'failed' ? ['danger', 'report.st.failed'] : latest.status === 'done' ? ['success', 'status.done'] : ['info', latest.status === 'queued' ? 'report.st.queued' : 'report.st.running'];
  const stText = st[1] === 'status.done' ? T('report.round', { n }) : `${T('report.round', { n })} · ${T(st[1] as Key)}`;
  const canApprove = session.admin && latest.status === 'awaiting_approval' && !latest.approval;
  const c = done?.counts ?? {};
  const reportHref = route(`report/${encodeURIComponent(a.id)}/`);
  return `<section class="stack ai" aria-labelledby="ai-h" style="--stack:var(--space-3)">${head}
    <p class="cluster" style="--cluster:var(--space-2)">${badge(st[0], stText)}<span class="meta">${esc(T('admin.ai.round', { n, v: latest.appVersion ?? '-' }))}</span></p>
    ${rr ? `<p class="meta">${esc(T('admin.ai.free', { used: rr.used ?? 0, max: rr.freeLimit ?? 2 }))}</p>` : ''}
    ${latest.status === 'failed' && latest.failReason ? `<p class="meta">${esc(latest.failReason)}</p>` : ''}
    ${canApprove ? `<div class="ai__approve stack" style="--stack:var(--space-2)"><p class="field__help" id="ai-help">${esc(T('admin.ai.approveHelp'))}</p><p><button type="button" class="btn btn--primary" data-approve-round aria-describedby="ai-help">${esc(T('admin.ai.approve'))}</button></p></div>` : ''}
    ${done ? `<div style="display:flex;gap:var(--space-4);align-items:center">${ringHtml(done.overall!, 64)}<div><p class="h4" style="font-size:var(--text-lg)">${esc(bandLabel(lang(), done.overall!))} · ${esc(T('report.round', { n: done.cycleNumber ?? done.number }))}</p>
      <p class="rcounts" style="flex-wrap:wrap">${(['blocking', 'improve', 'needs_human'] as const).map((o) => `<span class="rcount${o === 'blocking' && c.blocking ? ' rcount--blocking' : o === 'improve' && c.improve ? ' rcount--improve' : ''}">${c[o] ?? 0} ${esc(o === 'blocking' && (c[o] ?? 0) !== 1 ? T('level.blocking.n') : T(`outcome.${o}` as Key).toLowerCase())}</span>`).join('')}</p></div></div>
      ${pickLocalized(lang(), done.summary).text ? `<p class="meta" lang="${pickLocalized(lang(), done.summary).lang}">${esc(pickLocalized(lang(), done.summary).text)}</p>` : ''}` : ''}
    <p><a class="btn btn--secondary btn--sm" href="${reportHref}">${esc(T('admin.ai.report'))}</a></p>
  </section>`;
}

// ---------- events ----------
function bind(app?: AppDoc) {
  for (const b of $$<HTMLButtonElement>('[data-tab]', root)) {
    b.addEventListener('click', () => go({ tab: b.dataset.tab as AppStatus, app: wide.matches ? inTab(b.dataset.tab as AppStatus)[0]?.id ?? null : null }));
    b.addEventListener('keydown', (e) => {
      const tabs = $$<HTMLButtonElement>('[data-tab]', root);
      const i = tabs.indexOf(b);
      const cols = getComputedStyle(b.parentElement!).gridTemplateColumns.split(' ').length || tabs.length;
      const n = e.key === 'ArrowRight' ? (i + 1) % tabs.length : e.key === 'ArrowLeft' ? (i - 1 + tabs.length) % tabs.length
        : e.key === 'ArrowDown' ? (i + cols < tabs.length ? i + cols : i) : e.key === 'ArrowUp' ? (i - cols >= 0 ? i - cols : i)
        : e.key === 'Home' ? 0 : e.key === 'End' ? tabs.length - 1 : -1;
      if (n >= 0) { e.preventDefault(); tabs[n].click(); $<HTMLButtonElement>(`[data-tab="${TABS[n]}"]`, root)?.focus(); }
    });
  }
  for (const a of $$<HTMLAnchorElement>('[data-id]', root)) {
    a.addEventListener('click', (e) => { e.preventDefault(); go({ app: a.dataset.id! }); window.scrollTo({ top: 0 }); });
    a.addEventListener('keydown', (e) => {
      if (!wide.matches || (e.key !== 'ArrowDown' && e.key !== 'ArrowUp')) return;
      e.preventDefault();
      const rows = $$<HTMLAnchorElement>('[data-id]', root);
      const next = rows[rows.indexOf(a) + (e.key === 'ArrowDown' ? 1 : -1)];
      if (next) { go({ app: next.dataset.id! }); $<HTMLAnchorElement>(`[data-id="${CSS.escape(next.dataset.id!)}"]`, root)?.focus(); }
    });
  }
  $('[data-back]', root)?.addEventListener('click', () => { go({ app: null }); window.scrollTo({ top: 0 }); });
  if (!app) return;
  const notes = $<HTMLTextAreaElement>('#dn', root);
  const pnIt = $<HTMLTextAreaElement>('#pn-it', root);
  const pnEn = $<HTMLTextAreaElement>('#pn-en', root);
  const saveDraft = () => {
    if (!notes) return;
    sessionStorage.setItem(`appero.draft.${app.id}`, JSON.stringify({ notes: notes.value, it: pnIt?.value ?? '', en: pnEn?.value ?? '' }));
    $('#dn-c', root)!.textContent = T('admin.chars', { n: notes.value.length });
  };
  for (const el of [notes, pnIt, pnEn]) el?.addEventListener('input', saveDraft);
  notes?.addEventListener('input', () => { if (notes.value.trim()) { $('#dn-e', root)!.hidden = true; notes.removeAttribute('aria-invalid'); } });
  const blocking = blockingOf(app, checkCache.get(app.id) ?? null);

  $('[data-approve]', root)?.addEventListener('click', () => {
    if (blocking > 0) { $('#blk', root)?.scrollIntoView({ block: 'center' }); return; }
    confirmDialog(T('admin.confirmApprove', { name: app.listing.name }), T('admin.approve'), 'primary', () => decide(app, 'approved'));
  });
  $('[data-reject]', root)?.addEventListener('click', () => {
    if (!notes?.value.trim()) { $('#dn-e', root)!.hidden = false; notes?.setAttribute('aria-invalid', 'true'); notes?.focus({ preventScroll: true }); $('#dn-e', root)!.scrollIntoView({ block: 'center' }); return; }
    confirmDialog(T('admin.confirmReject', { name: app.listing.name }), T('admin.reject'), 'danger', () => decide(app, 'rejected'));
  });
  $('[data-suspend]', root)?.addEventListener('click', () => confirmDialog(T('admin.confirmSuspend', { name: app.listing.name }), T('admin.suspend'), 'danger', async () => {
    try { await store.setStatus(app, 'suspended'); showToast({ message: T('admin.suspended', { name: app.listing.name }), variant: 'success' }); go({ app: null }, true); window.scrollTo({ top: 0 }); }
    catch { showToast({ message: T('admin.writeError'), variant: 'error' }); }
  }));
  $('[data-approve-round]', root)?.addEventListener('click', () => {
    const round = roundCache.get(app.id)?.[0];
    if (!round) return;
    confirmDialog(T('admin.ai.confirm', { n: round.cycleNumber ?? round.number, name: app.listing.name }), T('admin.ai.approve'), 'primary', async () => {
      try { await store.approveRound(app, round, session.uid); round.approval = { by: session.uid, at: new Date().toISOString() }; showToast({ message: T('admin.ai.approved'), variant: 'success' }); render(); }
      catch (e) { console.error(e); showToast({ message: T('admin.writeError'), variant: 'error' }); }
    });
  });
  $('[data-republish]', root)?.addEventListener('click', async () => {
    try { await store.setStatus(app, 'published'); showToast({ message: T('admin.republished', { name: app.listing.name }), variant: 'success' }); go({ app: null }, true); window.scrollTo({ top: 0 }); }
    catch { showToast({ message: T('admin.writeError'), variant: 'error' }); }
  });
}

async function decide(app: AppDoc, decision: 'approved' | 'rejected') {
  const notes = $<HTMLTextAreaElement>('#dn', root)?.value.trim() ?? '';
  const it = $<HTMLTextAreaElement>('#pn-it', root)?.value.trim();
  const en = $<HTMLTextAreaElement>('#pn-en', root)?.value.trim();
  const publicNote = { ...(it ? { it } : {}), ...(en ? { en } : {}) };
  const retry = () => decide(app, decision);
  try {
    await store.decide(app, { decision, notes, publicNote: Object.keys(publicNote).length ? publicNote : undefined, uid: session.uid });
  } catch (e) {
    console.error(e);
    showToast({ message: T('admin.writeError'), variant: 'error', actionLabel: T('common.retry'), onAction: retry });
    return;
  }
  sessionStorage.removeItem(`appero.draft.${app.id}`);
  showToast({ message: T(decision === 'approved' ? 'admin.approved' : 'admin.rejected', { name: app.listing.name }), variant: 'success' });
  const remaining = inTab(tab).filter((a) => a.id !== app.id);
  go({ app: wide.matches ? remaining[0]?.id ?? null : null }, true);
  window.scrollTo({ top: 0 });
}

function confirmDialog(text: string, actionLabel: string, kind: 'primary' | 'danger', onOk: () => void | Promise<void>) {
  const d = document.createElement('dialog');
  d.className = 'dlg dlg--center';
  d.setAttribute('aria-labelledby', 'cf-t');
  // Short title ("Pubblicare X?") + explanation below: the dictionary string is "Title? Explanation".
  const q = text.indexOf('? ');
  const title = q > 0 ? text.slice(0, q + 1) : text;
  const body = q > 0 ? text.slice(q + 2) : '';
  d.innerHTML = `<div class="dlg__body stack" style="padding-block:var(--space-5)"><h2 class="dlg__title" id="cf-t">${esc(title)}</h2>${body ? `<p class="meta">${esc(body)}</p>` : ''}
    <div class="cluster dlg__actions"><button type="button" class="btn btn--secondary" data-cancel autofocus>${esc(T('common.cancel'))}</button><button type="button" class="btn btn--${kind}" data-ok>${esc(actionLabel)}</button></div></div>`;
  document.body.append(d);
  const opener = document.activeElement as HTMLElement | null;
  d.addEventListener('close', () => { d.remove(); opener?.focus?.(); });
  d.addEventListener('click', (e) => { if (e.target === d) d.close(); });
  $('[data-cancel]', d)!.addEventListener('click', () => d.close());
  $('[data-ok]', d)!.addEventListener('click', async (e) => {
    const b = e.currentTarget as HTMLButtonElement;
    b.setAttribute('aria-busy', 'true'); b.innerHTML = `<span class="btn__label">${esc(actionLabel)}</span><span class="btn__dots"><span></span><span></span><span></span></span>`;
    await onOk();
    d.close();
  });
  d.showModal();
}

// ---------- boot ----------
function forbidden(signedIn: boolean) {
  root.removeAttribute('aria-busy');
  root.innerHTML = `<div class="empty"><h2 class="empty__title">${esc(T('admin.forbidden.title'))}</h2><p class="lead">${esc(T('admin.forbidden.body'))}</p>
    <div class="cluster" style="justify-content:center">${signedIn ? '' : `<a class="btn btn--primary" href="${route('signin/')}?next=${encodeURIComponent(route('admin/'))}">${esc(T('account.signin'))}</a>`}<a class="btn btn--secondary" href="${route()}">${esc(T('common.home'))}</a></div></div>`;
}

watchSession(async (s) => {
  if (!s) return forbidden(false);
  if (!s.admin && !s.reviewer) return forbidden(true);
  session = s;
  try {
    store = await createStore();
    apps = await store.listApps();
    for (const a of apps) checkCache.set(a.id, await store.getCheck(a).catch(() => null));
    await Promise.all(apps.filter((a) => a.reviewRounds?.latest?.id).map(async (a) => roundCache.set(a.id, await store.getRounds(a).catch(() => []))));
  } catch (e) {
    console.error(e);
    root.removeAttribute('aria-busy');
    root.innerHTML = `<div class="empty"><h2 class="empty__title">${esc(T('common.error'))}</h2><div class="cluster" style="justify-content:center"><button class="btn btn--primary" data-retry>${esc(T('common.retry'))}</button></div></div>`;
    $('[data-retry]', root)?.addEventListener('click', () => location.reload());
    return;
  }
  readUrl();
  if (wide.matches && !selected) { const first = inTab(tab)[0]; if (first) selected = first.id; }
  render();
});

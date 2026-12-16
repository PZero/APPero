// Charts of the review report (spec: docs/design/PAGINE.md §11, method: dataviz skill).
// - Outcomes: thin segmented bar + legend with the counts (one whole, <= 5 parts; the legend carries the figures).
// - Areas: meter list (one hue, value at the end, dashed reference line at the 60 minimum).
// - Trend: line with dots over the completed rounds, dashed reference at 70 ("Buona"), table view below.
// Colours are tokens from styles/report.css (--viz-*), validated with the dataviz validator for light and dark.
import { esc, T, lang } from './dom';
import { icon } from '../lib/icons';
import { AREA_MIN, OUTCOME_BAR, OUTCOME_ICON, REVIEW_AREAS, SCORE_MIN } from '../lib/review';
import { shortDate } from '../lib/format';
import { bandLabel } from '../lib/score';
import type { Key } from '../i18n';
import type { Outcome, ReviewRound } from '../data/types';

const nf = () => new Intl.NumberFormat(lang());
const areaName = (a: string) => T(`rarea.${a}` as Key);
const outcomeName = (o: Outcome) => T(`outcome.${o}` as Key);

export function outcomesChart(r: ReviewRound): string {
  const c = r.counts ?? {};
  const parts = OUTCOME_BAR.map((o) => ({ o, n: c[o] ?? 0 })).filter((p) => p.n > 0);
  const judged = parts.reduce((s, p) => s + p.n, 0);
  if (!judged) return '';
  const list = parts.map((p) => `${nf().format(p.n)} ${outcomeName(p.o).toLowerCase()}`).join(', ');
  return `<figure class="viz" aria-labelledby="viz-o-h">
    <figcaption><h2 id="viz-o-h" class="viz__h">${esc(T('report.chart.outcomes'))}</h2><p class="meta">${esc(T('report.chart.outcomes.sub', { n: nf().format(judged) }))}</p></figcaption>
    <div class="seg" data-tipwrap>
      <div class="seg__bar" role="img" aria-label="${esc(T('report.chart.outcomes.aria', { list }))}">${parts.map((p) => `<span class="seg__p" style="--c:var(--viz-${p.o});flex-grow:${p.n}" data-tip="${esc(`${nf().format(p.n)}|${outcomeName(p.o)} · ${Math.round((p.n / judged) * 100)}%`)}"></span>`).join('')}</div>
      <div class="viz-tip" role="presentation" hidden></div>
    </div>
    <ul class="legend" role="list">${parts.map((p) => `<li class="legend__i"><span class="legend__sw" style="--c:var(--viz-${p.o})" aria-hidden="true"></span><span class="i legend__ico">${icon(OUTCOME_ICON[p.o], 16)}</span><span class="legend__t">${esc(outcomeName(p.o))}</span><span class="legend__n tabular">${nf().format(p.n)}</span></li>`).join('')}</ul>
    ${c.not_applicable ? `<p class="caption">${esc(T('report.good.more', { n: nf().format(c.not_applicable) }))}</p>` : ''}
  </figure>`;
}

export function areasChart(r: ReviewRound): string {
  const s = r.areaScores ?? {};
  const judged = REVIEW_AREAS.filter((a) => typeof s[a] === 'number');
  const skipped = REVIEW_AREAS.filter((a) => typeof s[a] !== 'number' && a !== 'MAN');
  if (!judged.length) return '';
  return `<figure class="viz" aria-labelledby="viz-a-h">
    <figcaption><h2 id="viz-a-h" class="viz__h">${esc(T('report.chart.areas'))}</h2><p class="meta">${esc(T('report.chart.areas.sub'))}</p></figcaption>
    <div class="meters" style="--ref:${AREA_MIN}%">
      <p class="meters__ref caption" aria-hidden="true"><span>${esc(T('report.chart.min'))}</span></p>
      <ul role="list" class="meters__list">${judged.map((a) => {
        const v = s[a];
        const below = v < AREA_MIN;
        return `<li class="meter${below ? ' meter--below' : ''}">
          <span class="meter__name">${esc(areaName(a))}${below ? `<small class="meter__flag"><span class="i">${icon('octagon-alert', 14)}</span>${esc(T('report.chart.areaBelow'))}</small>` : ''}</span>
          <span class="meter__val tabular">${v}<span class="visually-hidden"> / 100</span></span>
          <span class="meter__bar" aria-hidden="true"><span class="meter__fill" style="--v:${v}%"></span><span class="meter__refline"></span></span>
        </li>`;
      }).join('')}</ul>
    </div>
    ${skipped.length ? `<p class="caption">${esc(T('report.chart.notJudged'))}: ${esc(skipped.map(areaName).join(', '))}.</p>` : ''}
  </figure>`;
}

/** Done rounds, oldest first. */
const series = (rounds: ReviewRound[]) => rounds.filter((r) => r.status === 'done' && typeof r.overall === 'number').sort((a, b) => a.number - b.number);

export function trendChart(rounds: ReviewRound[]): string {
  const pts = series(rounds);
  if (pts.length < 2) return '';
  const list = pts.map((r) => `${T('report.round', { n: r.number })} ${r.overall}`).join(', ');
  const rows = pts.map((r) => `<tr><th scope="row">${esc(T('report.round', { n: r.number }))}</th><td>${esc(shortDate(lang(), r.finishedAt ?? r.createdAt ?? ''))}</td><td>${esc(r.appVersion ?? '–')}</td><td class="tabular">${r.overall}</td><td class="tabular">${r.counts?.blocking ?? 0}</td></tr>`).join('');
  return `<figure class="viz" aria-labelledby="viz-t-h">
    <figcaption><h2 id="viz-t-h" class="viz__h">${esc(T('report.chart.trend'))}</h2><p class="meta">${esc(T('report.chart.trend.sub'))}</p></figcaption>
    <div class="trend" data-trend data-tipwrap role="img" aria-label="${esc(T('report.chart.trend.aria', { list }))}"></div>
    <details class="viz-table"><summary>${esc(T('report.chart.table'))}</summary>
      <div class="viz-table__wrap"><table><thead><tr><th scope="col">${esc(T('report.chart.col.round'))}</th><th scope="col">${esc(T('report.chart.col.date'))}</th><th scope="col">${esc(T('report.chart.col.version'))}</th><th scope="col">${esc(T('report.chart.col.score'))}</th><th scope="col">${esc(T('report.chart.col.blocking'))}</th></tr></thead><tbody>${rows}</tbody></table></div>
    </details>
  </figure>`;
}

/** Draws the trend SVG at the container's real width (text never stretches). */
export function drawTrend(el: HTMLElement, rounds: ReviewRound[]) {
  const pts = series(rounds);
  const w = Math.max(220, el.clientWidth);
  const h = 200, padL = 34, padR = 16, padT = 26, padB = 30;
  const iw = w - padL - padR, ih = h - padT - padB;
  const x = (i: number) => padL + (pts.length === 1 ? iw / 2 : (i / (pts.length - 1)) * iw);
  const y = (v: number) => padT + ih - (v / 100) * ih;
  const label = (i: number) => pts.length <= 6 || i === 0 || i === pts.length - 1;
  const grid = [0, 50, 100].map((v) => `<line class="trend__grid" x1="${padL}" x2="${w - padR}" y1="${y(v)}" y2="${y(v)}"/><text class="trend__tick" x="${padL - 8}" y="${y(v) + 4}" text-anchor="end">${v}</text>`).join('');
  const ref = `<line class="trend__ref" x1="${padL}" x2="${w - padR}" y1="${y(SCORE_MIN)}" y2="${y(SCORE_MIN)}"/><text class="trend__reft" x="${w - padR}" y="${y(SCORE_MIN) + 14}" text-anchor="end">${esc(T('report.chart.trend.ref'))}</text>`;
  const path = pts.map((r, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(r.overall!).toFixed(1)}`).join(' ');
  const area = `${path} L${x(pts.length - 1).toFixed(1)},${y(0)} L${x(0).toFixed(1)},${y(0)} Z`;
  const dots = pts.map((r, i) => `<g class="trend__pt">
      <circle class="trend__dot" cx="${x(i)}" cy="${y(r.overall!)}" r="5"/>
      ${label(i) ? `<text class="trend__val" x="${x(i)}" y="${y(r.overall!) - 12}" text-anchor="middle">${r.overall}</text>` : ''}
      <text class="trend__x" x="${x(i)}" y="${h - 8}" text-anchor="${pts.length > 1 && i === 0 ? 'start' : pts.length > 1 && i === pts.length - 1 ? 'end' : 'middle'}">${esc(T('report.round', { n: r.number }))}</text>
      <rect class="trend__hit" x="${x(i) - 22}" y="${padT - 10}" width="44" height="${ih + 20}" data-tip="${esc(`${r.overall}|${T('report.round', { n: r.number })} · ${bandLabel(lang(), r.overall!)} · ${shortDate(lang(), r.finishedAt ?? r.createdAt ?? '')}`)}"/>
    </g>`).join('');
  el.innerHTML = `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" aria-hidden="true" focusable="false">${grid}${ref}<path class="trend__area" d="${area}"/><path class="trend__line" d="${path}"/>${dots}</svg><div class="viz-tip" role="presentation" hidden></div>`;
}

/** Hover tooltips (pointer only: every value is also in the legend, labels or table view). */
export function bindTips(root: ParentNode) {
  for (const wrap of root.querySelectorAll<HTMLElement>('[data-tipwrap]')) {
    if (wrap.dataset.tipBound) continue;
    wrap.dataset.tipBound = '1';
    wrap.addEventListener('pointermove', (e) => {
      const tip = wrap.querySelector<HTMLElement>('.viz-tip');
      const t = (e.target as Element).closest<HTMLElement | SVGElement>('[data-tip]');
      if (!tip) return;
      if (!t || e.pointerType !== 'mouse') { tip.hidden = true; wrap.querySelector('.is-hot')?.classList.remove('is-hot'); return; }
      const [val, name] = (t.getAttribute('data-tip') ?? '').split('|');
      tip.replaceChildren(Object.assign(document.createElement('strong'), { textContent: val }), Object.assign(document.createElement('span'), { textContent: name }));
      wrap.querySelector('.is-hot')?.classList.remove('is-hot');
      (t.closest('.trend__pt') ?? t).classList.add('is-hot');
      const r = wrap.getBoundingClientRect();
      tip.hidden = false;
      const left = Math.min(Math.max(e.clientX - r.left - tip.offsetWidth / 2, 0), r.width - tip.offsetWidth);
      tip.style.transform = `translate(${left}px, ${e.clientY - r.top - tip.offsetHeight - 14}px)`;
    });
    wrap.addEventListener('pointerleave', () => { const tip = wrap.querySelector<HTMLElement>('.viz-tip'); if (tip) tip.hidden = true; wrap.querySelector('.is-hot')?.classList.remove('is-hot'); });
  }
}

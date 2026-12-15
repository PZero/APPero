// Island for the app page: install sheet, screenshot rails + lightbox, description "More".
import { $, $$, lang } from './dom';
import { detectDevice, type DeviceId } from '../lib/install';

// ---------- Install sheet ----------
const dlg = $<HTMLDialogElement>('#install-dialog');
const openers = $$<HTMLAnchorElement>('[data-install-open]');
if (dlg) {
  const tabs = $$<HTMLButtonElement>('[data-device]', dlg);
  const panels = $$('[data-panel]', dlg);
  const cta = $<HTMLAnchorElement>('[data-install-cta]', dlg)!;
  const done = $('[data-done]', dlg)!;
  const detected = detectDevice();
  tabs.find((t) => t.dataset.device === detected)?.insertAdjacentHTML('beforeend', ` <span class="caption" style="margin-inline-start:4px">· ${dlg.dataset.yours}</span>`);
  // Detected device first in the scroller.
  const first = tabs.find((t) => t.dataset.device === detected);
  if (first) first.parentElement!.prepend(first);

  const select = (id: DeviceId, focus = false) => {
    for (const t of tabs) {
      const on = t.dataset.device === id;
      t.setAttribute('aria-selected', String(on));
      t.tabIndex = on ? 0 : -1;
      if (on && focus) t.focus();
    }
    for (const p of panels) p.hidden = p.dataset.panel !== id;
    const installable = tabs.find((t) => t.dataset.device === id)?.dataset.installable === 'true';
    const label = $('.btn__label', cta);
    if (label) label.textContent = installable ? dlg.dataset.cta! : dlg.dataset.ctaBrowser!;
  };
  select(detected);
  // Fade the trailing edge of the device scroller only while there is more to see.
  const strip = $('[data-device-tabs]', dlg);
  const edge = () => strip && strip.classList.toggle('is-end', strip.scrollLeft + strip.clientWidth >= strip.scrollWidth - 2);
  strip?.addEventListener('scroll', edge, { passive: true });
  dlg.addEventListener('toggle', edge);
  const order = () => $$<HTMLButtonElement>('[data-device]', dlg);
  for (const t of tabs) {
    t.addEventListener('click', () => select(t.dataset.device as DeviceId));
    t.addEventListener('keydown', (e) => {
      const list = order();
      const i = list.indexOf(t);
      let n = -1;
      if (e.key === 'ArrowRight') n = (i + 1) % list.length;
      else if (e.key === 'ArrowLeft') n = (i - 1 + list.length) % list.length;
      else if (e.key === 'Home') n = 0;
      else if (e.key === 'End') n = list.length - 1;
      if (n >= 0) { e.preventDefault(); select(list[n].dataset.device as DeviceId, true); }
    });
  }
  let trigger: HTMLElement | null = null;
  const open = (from: HTMLElement) => { trigger = from; done.hidden = true; dlg.showModal(); edge(); history.replaceState(null, '', '#installa'); };
  for (const o of openers) o.addEventListener('click', (e) => { e.preventDefault(); open(o); });
  cta.addEventListener('click', () => { done.hidden = false; });
  $('[data-close]', dlg)?.addEventListener('click', () => dlg.close());
  dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
  dlg.addEventListener('close', () => { history.replaceState(null, '', location.pathname + location.search); trigger?.focus(); });
  if (location.hash === '#installa') open(openers[0]);
}

// ---------- Screenshot rails ----------
for (const wrap of $$('[data-rail-wrap]')) {
  const rail = $('.shot-rail', wrap)!;
  const step = () => Math.max(rail.clientWidth * 0.8, 200);
  const arrows = $('.rail-arrows', wrap);
  const fit = () => { if (arrows) arrows.hidden = rail.scrollWidth <= rail.clientWidth + 2; };
  fit();
  new ResizeObserver(fit).observe(rail);
  $('[data-rail-prev]', wrap)?.addEventListener('click', () => rail.scrollBy({ left: -step(), behavior: 'smooth' }));
  $('[data-rail-next]', wrap)?.addEventListener('click', () => rail.scrollBy({ left: step(), behavior: 'smooth' }));
}

// ---------- Lightbox ----------
const lb = $<HTMLDialogElement>('#lightbox');
if (lb) {
  const img = $<HTMLImageElement>('.lb__img', lb)!;
  let items: HTMLImageElement[] = [];
  let idx = 0;
  let from: HTMLElement | null = null;
  const show = (i: number) => {
    idx = (i + items.length) % items.length;
    img.src = items[idx].dataset.full ?? items[idx].src;
    img.alt = lb.dataset.tpl!.replace('{i}', String(idx + 1)).replace('{n}', String(items.length));
  };
  for (const b of $$<HTMLButtonElement>('[data-lightbox]')) {
    const rail = b.closest('.shot-rail')!;
    b.addEventListener('click', () => {
      items = $$<HTMLImageElement>('img', rail);
      for (const im of items) im.dataset.full = im.closest<HTMLElement>('[data-lightbox]')!.dataset.lightbox!;
      from = b;
      show(items.indexOf($('img', b) as HTMLImageElement));
      lb.showModal();
    });
  }
  $('[data-lb-prev]', lb)?.addEventListener('click', () => show(idx - 1));
  $('[data-lb-next]', lb)?.addEventListener('click', () => show(idx + 1));
  $('[data-lb-close]', lb)?.addEventListener('click', () => lb.close());
  lb.addEventListener('close', () => from?.focus());
  lb.addEventListener('keydown', (e) => { if (e.key === 'ArrowLeft') show(idx - 1); if (e.key === 'ArrowRight') show(idx + 1); });
  let x0 = 0;
  lb.addEventListener('touchstart', (e) => { x0 = e.touches[0].clientX; }, { passive: true });
  lb.addEventListener('touchend', (e) => { const dx = e.changedTouches[0].clientX - x0; if (Math.abs(dx) > 50) show(idx + (dx < 0 ? 1 : -1)); });
}

// ---------- Description "More" ----------
const more = $<HTMLButtonElement>('[data-more]');
const body = $('#desc-body');
if (more && body) {
  if (body.scrollHeight > body.clientHeight + 2) more.hidden = false;
  more.addEventListener('click', () => {
    const open = body.classList.toggle('is-open');
    more.setAttribute('aria-expanded', String(open));
    more.textContent = open ? more.dataset.lessLabel! : more.dataset.moreLabel!;
  });
}
void lang;

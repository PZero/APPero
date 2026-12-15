// Island for the app page: install sheet, screenshot rails + lightbox, description "More".
import { $, $$, lang } from './dom';
import { detectDevice, type DeviceId } from '../lib/install';

// ---------- Install sheet ----------
const dlg = $<HTMLDialogElement>('#install-dialog');
const openers = $$<HTMLAnchorElement>('[data-install-open]');
if (dlg) {
  const sel = $<HTMLSelectElement>('[data-device-select]', dlg)!;
  const panels = $$('[data-panel]', dlg);
  const cta = $<HTMLAnchorElement>('[data-install-cta]', dlg)!;
  const done = $('[data-done]', dlg)!;
  const detected = detectDevice();
  // Detected device first in the list, marked as "yours".
  const mine = [...sel.options].find((o) => o.value === detected);
  if (mine) { mine.textContent += ` (${dlg.dataset.yours!.toLowerCase()})`; sel.prepend(mine); }

  const select = (id: DeviceId) => {
    sel.value = id;
    for (const p of panels) p.hidden = p.dataset.panel !== id;
    const installable = sel.selectedOptions[0]?.dataset.installable === 'true';
    const label = $('.btn__label', cta);
    if (label) label.textContent = installable ? dlg.dataset.cta! : dlg.dataset.ctaBrowser!;
  };
  select(detected);
  sel.addEventListener('change', () => select(sel.value as DeviceId));
  let trigger: HTMLElement | null = null;
  const open = (from: HTMLElement) => { trigger = from; done.hidden = true; dlg.showModal(); history.replaceState(null, '', '#installa'); };
  for (const o of openers) o.addEventListener('click', (e) => { e.preventDefault(); open(o); });
  cta.addEventListener('click', () => { done.hidden = false; });
  $('[data-close]', dlg)?.addEventListener('click', () => dlg.close());
  dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
  dlg.addEventListener('close', () => { history.replaceState(null, '', location.pathname + location.search); trigger?.focus(); });
  if (location.hash === '#installa') open(openers[0]);
}

// ---------- "Tienila sul telefono": steps for the detected device ----------
{
  const mine = detectDevice();
  for (const p of $$<HTMLElement>('[data-keep]')) p.hidden = p.dataset.keep !== mine;
}

// ---------- Try bar: shown once the stage's "Provala ora" has scrolled out of view ----------
{
  const bar = $('.try-bar');
  const primary = $('.stage [data-open-app]');
  if (bar && primary && 'IntersectionObserver' in window) {
    // Top margin = the floating header pill: a button hidden under it counts as gone.
    new IntersectionObserver(([e]) => {
      bar.classList.toggle('is-on', !e.isIntersecting && e.boundingClientRect.top < window.innerHeight / 2);
    }, { rootMargin: '-72px 0px 0px 0px' }).observe(primary);
  } else bar?.classList.add('is-on');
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

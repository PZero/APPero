// Tiny script loaded on every page: header border, language preference, cached account menu,
// icon fallbacks, offline toast, service worker. No Firebase here.
import { $, $$, BASE, T, esc, lang, route } from './dom';
import { showToast } from './toast';

// Header hairline appears after 8px of scroll (IntersectionObserver on a sentinel, no scroll listener).
const sentinel = $('#header-sentinel');
const header = $('[data-header]');
if (sentinel && header && 'IntersectionObserver' in window) {
  new IntersectionObserver(([e]) => header.classList.toggle('is-scrolled', !e.isIntersecting)).observe(sentinel);
}

// Language switch keeps query and hash (admin detail, install anchor) and remembers the choice.
for (const a of $$<HTMLAnchorElement>('[data-lang-switch]')) {
  a.href += location.search + location.hash;
  a.addEventListener('click', () => { try { localStorage.setItem('appero.lang', a.dataset.langSwitch!); } catch { /* ignore */ } });
}

// "Sign in" link remembers where to come back to.
const signin = $<HTMLAnchorElement>('[data-signin]');
if (signin) signin.href += `?next=${encodeURIComponent(location.pathname + location.search)}`;

// Broken app icon -> initial letter.
document.addEventListener('error', (e) => {
  const img = e.target;
  if (!(img instanceof HTMLImageElement) || !img.matches('img[data-initial]')) return;
  const wrap = img.closest('.app-icon') ?? img;
  const span = document.createElement('span');
  span.className = 'app-icon';
  span.style.cssText = `${(wrap as HTMLElement).getAttribute('style') ?? ''};display:grid;place-items:center;font-weight:700;font-size:calc(var(--icon-size) * .4)`;
  span.textContent = img.dataset.initial ?? '';
  span.setAttribute('aria-hidden', 'true');
  wrap.replaceWith(span);
}, true);

// Account menu from the cached profile (written by the auth islands).
const slot = $('[data-account]');
try {
  const cached = JSON.parse(localStorage.getItem('appero.user') ?? 'null') as { name: string; photo: string; staff: boolean } | null;
  if (slot && cached) {
    const initial = esc(cached.name.trim().charAt(0).toUpperCase());
    slot.innerHTML = `<button type="button" class="acc-btn" popovertarget="acc-menu" aria-label="${esc(T('account.menu'))}">${cached.photo ? `<img class="avatar" src="${esc(cached.photo)}" alt="" width="32" height="32" referrerpolicy="no-referrer">` : `<span class="avatar">${initial}</span>`}</button>
<div id="acc-menu" class="acc-menu" popover role="menu">
  <p class="acc-menu__name">${esc(cached.name)}</p>
  <a role="menuitem" href="${route('me/')}">${esc(T('account.area'))}</a>
  ${cached.staff ? `<a role="menuitem" href="${route('admin/')}">${esc(T('account.review'))}</a>` : ''}
  <button type="button" role="menuitem" data-signout>${esc(T('account.signout'))}</button>
</div>`;
    $('[data-signout]', slot)?.addEventListener('click', async () => {
      const { signOut } = await import('./session');
      await signOut();
      location.href = route();
    });
  }
} catch { /* ignore broken cache */ }

// Offline notice.
const offlineToast = () => showToast({ message: T('common.offline') });
window.addEventListener('offline', offlineToast);
if (!navigator.onLine) offlineToast();

// Service worker (production build only).
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  navigator.serviceWorker.register(`${BASE}/sw.js`, { scope: `${BASE}/` }).catch(() => {});
}
void lang;

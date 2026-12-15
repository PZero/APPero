import { GithubAuthProvider, GoogleAuthProvider, getRedirectResult, signInWithPopup, signInWithRedirect, type AuthProvider } from 'firebase/auth';
import { auth, DEMO, firebaseConfigured } from './firebase';
import { watchSession, demoSession, CACHE_KEY } from './session';
import { showToast } from './toast';
import { $, $$, T, route } from './dom';

const root = $('[data-signin-root]')!;
const errBox = $('[data-error]', root)!;
const buttons = $$<HTMLAnchorElement | HTMLButtonElement>('[data-provider]', root);
const next = (() => {
  const n = new URLSearchParams(location.search).get('next');
  return n && n.startsWith('/') && !n.startsWith('//') ? n : route('me/');
})();

function fail(msg: string) {
  errBox.textContent = msg; errBox.hidden = false;
  reset();
}
function busy(btn: HTMLElement) {
  errBox.hidden = true;
  for (const b of buttons) {
    if (b === btn) { b.setAttribute('aria-busy', 'true'); const l = $('.btn__label', b); if (l) { (b as HTMLElement).dataset.label = l.innerHTML; l.textContent = T('signin.progress'); l.style.opacity = '1'; } }
    else b.setAttribute('aria-disabled', 'true');
  }
}
function reset() {
  for (const b of buttons) {
    b.removeAttribute('aria-busy'); b.removeAttribute('aria-disabled');
    const l = $('.btn__label', b); if (l && b.dataset.label) l.innerHTML = b.dataset.label;
  }
}
function done(name: string) {
  sessionStorage.setItem('appero.welcome', name);
  location.href = next;
}

if (!DEMO && !firebaseConfigured()) {
  errBox.textContent = T('signin.unavailable'); errBox.hidden = false;
  for (const b of buttons) b.setAttribute('aria-disabled', 'true');
} else {
  // Back from a redirect flow?
  if (!DEMO) getRedirectResult(auth()).catch((e) => handleError(e));
  watchSession((s) => { if (s && sessionStorage.getItem('appero.signing')) { sessionStorage.removeItem('appero.signing'); done(s.name); } });
  for (const b of buttons) {
    b.addEventListener('click', async (ev) => {
      ev.preventDefault();
      if (b.getAttribute('aria-disabled') === 'true' || b.getAttribute('aria-busy') === 'true') return;
      busy(b);
      if (DEMO) { localStorage.setItem(CACHE_KEY, JSON.stringify({ ...demoSession, staff: true })); done(demoSession.name); return; }
      const provider: AuthProvider = b.dataset.provider === 'github' ? new GithubAuthProvider() : new GoogleAuthProvider();
      sessionStorage.setItem('appero.signing', '1');
      try {
        const r = await signInWithPopup(auth(), provider);
        sessionStorage.removeItem('appero.signing');
        done(r.user.displayName || r.user.email || '');
      } catch (e) {
        const code = (e as { code?: string }).code ?? '';
        if (code === 'auth/popup-blocked') { await signInWithRedirect(auth(), provider); return; }
        handleError(e, b.dataset.provider === 'github' ? 'GitHub' : 'Google');
      }
    });
  }
}

function handleError(e: unknown, provider = '') {
  sessionStorage.removeItem('appero.signing');
  const code = (e as { code?: string }).code ?? '';
  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') { reset(); return; }
  if (code === 'auth/account-exists-with-different-credential') {
    fail(T('signin.exists', { provider: provider === 'GitHub' ? 'Google' : 'GitHub' }));
  } else fail(T('signin.error'));
  showToast({ message: T('signin.error'), variant: 'error' });
}

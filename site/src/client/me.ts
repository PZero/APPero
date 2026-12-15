import { watchSession, saveLang, signOut, type Session } from './session';
import { showToast } from './toast';
import { $, T, esc, lang, route } from './dom';
import { icon } from '../lib/icons';

const root = $('#me-root')!;

function signedOut() {
  root.removeAttribute('aria-busy');
  root.innerHTML = `<div class="empty"><div class="empty__art" aria-hidden="true"><span class="ghost-squircle"></span><span class="ghost-squircle"></span><span class="ghost-squircle"></span></div><h2 class="empty__title">${esc(T('me.signinEmpty.title'))}</h2><p class="lead">${esc(T('me.signinEmpty.body'))}</p>
  <div class="cluster" style="justify-content:center"><a class="btn btn--primary" href="${route('signin/')}?next=${encodeURIComponent(route('me/'))}">${esc(T('account.signin'))}</a></div></div>`;
}

function signedIn(s: Session) {
  root.removeAttribute('aria-busy');
  const staff = s.admin || s.reviewer;
  const cur = lang();
  root.innerHTML = `
  <div class="stack" style="--stack: var(--space-5)">
    <h1 class="visually-hidden">${esc(T('nav.you'))}</h1>
    <section class="me-id">
      ${s.photo ? `<img class="avatar avatar--lg" src="${esc(s.photo)}" alt="" width="64" height="64" referrerpolicy="no-referrer">` : `<span class="avatar avatar--lg" aria-hidden="true">${esc(s.name.charAt(0).toUpperCase())}</span>`}
      <div><p class="h3">${esc(s.name)}</p>
      <p class="meta">${esc(T('me.linked', { provider: s.provider === 'github' ? 'GitHub' : 'Google' }))}${s.login ? ` · @${esc(s.login)}` : ''}</p></div>
    </section>
    ${staff ? `<a class="panel-link" href="${route('admin/')}"><span class="panel-link__ico">${icon('shield-check', 20)}</span><span class="panel-link__t"><strong>${esc(T('me.review'))}</strong></span><span class="i">${icon('chevron-right', 20)}</span></a>` : ''}
    <section class="panel" aria-labelledby="pref-h">
      <h2 id="pref-h" class="panel__h">${esc(T('me.prefs'))}</h2>
      <fieldset><legend class="meta" style="margin-bottom:var(--space-2)">${esc(T('me.language'))}</legend>
        <div class="radio-row">
          <label><input type="radio" name="lang" value="it" ${cur === 'it' ? 'checked' : ''}> Italiano</label>
          <label><input type="radio" name="lang" value="en" ${cur === 'en' ? 'checked' : ''}> English</label>
        </div></fieldset>
    </section>
    ${s.provider === 'github' ? `<section class="panel" aria-labelledby="dev-h">
      <div class="panel__art" aria-hidden="true"><span class="ghost-squircle"></span><span class="ghost-squircle"></span><span class="ghost-squircle"></span></div>
      <div><h2 id="dev-h" class="panel__h">${esc(T('me.dev'))}</h2><p class="meta" style="margin-top:var(--space-1)">${esc(T('me.dev.body'))}</p></div>
      <p><a class="btn btn--secondary btn--sm" href="${route('developers/')}">${esc(T('me.dev.link'))}</a></p></section>` : ''}
    <p><button type="button" class="btn btn--danger btn--sm" data-signout>${icon('log-out', 18)}<span class="btn__label">${esc(T('account.signout'))}</span></button></p>
  </div>`;
  for (const r of root.querySelectorAll<HTMLInputElement>('input[name=lang]')) {
    r.addEventListener('change', async () => {
      const l = r.value as 'it' | 'en';
      try { await saveLang(s.uid, l); } catch { showToast({ message: T('admin.writeError'), variant: 'error' }); return; }
      sessionStorage.setItem('appero.toast', l === 'it' ? 'Preferenza salvata' : 'Preference saved');
      location.href = location.pathname.replace(/^(.*\/)(it|en)\//, `$1${l}/`);
    });
  }
  $('[data-signout]', root)?.addEventListener('click', async () => { await signOut(); location.href = route(); });
  const pending = sessionStorage.getItem('appero.toast');
  if (pending) { sessionStorage.removeItem('appero.toast'); showToast({ message: pending, variant: 'success' }); }
  const w = sessionStorage.getItem('appero.welcome');
  if (w) { sessionStorage.removeItem('appero.welcome'); showToast({ message: T('signin.welcome', { name: w }), variant: 'success' }); }
}

watchSession((s) => (s ? signedIn(s) : signedOut()));

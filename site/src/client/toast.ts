import { icon } from '../lib/icons';
import { T, esc } from './dom';

let timer: number | undefined;

export interface ToastOptions { message: string; variant?: 'neutral' | 'success' | 'error'; actionLabel?: string; onAction?: () => void; persist?: boolean; /** Lucide name from lib/icons; defaults by variant. */ icon?: string }

/** One visible toast at a time: a new one replaces the old one. */
export function showToast(o: ToastOptions) {
  const region = document.getElementById('toast-region');
  if (!region) return;
  window.clearTimeout(timer);
  const ico = o.icon ? icon(o.icon, 18) : o.variant === 'success' ? icon('check', 18, 2.5) : o.variant === 'error' ? icon('octagon-alert', 18) : '';
  region.setAttribute('role', o.variant === 'error' ? 'alert' : 'status');
  region.innerHTML = `<div class="toast toast--${o.variant ?? 'neutral'}${o.actionLabel ? ' toast--action' : ''}">${ico ? `<span class="i toast__ico" aria-hidden="true">${ico}</span>` : ''}<span class="toast__msg">${esc(o.message)}</span>${o.actionLabel ? `<button type="button" class="toast__act" data-act>${esc(o.actionLabel)}</button>` : ''}<button type="button" class="toast__x" data-x aria-label="${esc(T('app.close'))}">${icon('x', 18)}</button></div>`;
  const el = region.firstElementChild as HTMLElement;
  const close = () => { region.innerHTML = ''; };
  el.querySelector('[data-x]')!.addEventListener('click', close);
  el.querySelector('[data-act]')?.addEventListener('click', () => { close(); o.onAction?.(); });
  if (o.persist) return; // update prompt stays until dismissed
  const start = () => { timer = window.setTimeout(close, o.actionLabel ? 6000 : 4000); };
  el.addEventListener('mouseenter', () => window.clearTimeout(timer));
  el.addEventListener('focusin', () => window.clearTimeout(timer));
  el.addEventListener('mouseleave', start);
  start();
}

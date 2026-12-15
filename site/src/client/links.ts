import { BASE } from './dom';
export const kitHref = () => `${BASE}/APPERO.md`;

// Installed iOS web app: same-origin links stay inside the standalone window even when out of scope.
// For external app links hand the URL to Safari (x-safari-https://, iOS 17+). Elsewhere keep target=_blank.
const isIosStandalone = (): boolean => {
  const n = navigator as Navigator & { standalone?: boolean };
  const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (!ios) return false;
  return n.standalone === true || matchMedia('(display-mode: standalone)').matches;
};
export const safariUrl = (href: string): string => href.replace(/^https:\/\//i, 'x-safari-https://').replace(/^http:\/\//i, 'x-safari-http://');
export const openExternal = (url: string): void => { location.href = url; };
export function initExternalLinks(): void {
  document.addEventListener('click', (e) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey) return;
    const a = (e.target as Element | null)?.closest?.<HTMLAnchorElement>('a[target="_blank"][href]');
    if (!a || !/^https?:$/.test(a.protocol) || !isIosStandalone()) return;
    e.preventDefault();
    openExternal(safariUrl(a.href));
  });
}

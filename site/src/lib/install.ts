export type DeviceId = 'ios-safari' | 'ios-other' | 'android-chromium' | 'android-firefox' | 'desktop-chromium' | 'mac-safari' | 'desktop-firefox' | 'other';

export const DEVICES: { id: DeviceId; installable: boolean; steps: string[] }[] = [
  { id: 'ios-safari', installable: true, steps: ['square-arrow-up', 'plus', 'check'] },
  { id: 'ios-other', installable: true, steps: ['square-arrow-up', 'plus', 'check'] },
  { id: 'android-chromium', installable: true, steps: ['ellipsis-vertical', 'download', 'check'] },
  { id: 'android-firefox', installable: true, steps: ['ellipsis-vertical', 'download', 'check'] },
  { id: 'desktop-chromium', installable: true, steps: ['download', 'check', 'monitor'] },
  { id: 'mac-safari', installable: true, steps: ['square-arrow-up', 'plus', 'check'] },
  { id: 'desktop-firefox', installable: false, steps: ['globe'] },
  { id: 'other', installable: true, steps: ['globe'] },
];

/** Client-side detection (userAgentData first, then UA). */
export function detectDevice(): DeviceId {
  const ua = navigator.userAgent;
  const nav = navigator as Navigator & { userAgentData?: { platform?: string; brands?: { brand: string }[] } };
  const platform = nav.userAgentData?.platform ?? '';
  const brands = (nav.userAgentData?.brands ?? []).map((b) => b.brand).join(' ');
  const isIOS = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const isAndroid = /Android/i.test(ua) || platform === 'Android';
  const firefox = /Firefox|FxiOS/.test(ua);
  const chromium = /Chrome|Chromium|CriOS|EdgA?|Edg\//.test(ua) || /Chromium|Chrome|Edge/.test(brands);
  if (isIOS) return /CriOS|FxiOS|EdgiOS|OPiOS/.test(ua) ? 'ios-other' : 'ios-safari';
  if (isAndroid) return firefox ? 'android-firefox' : chromium ? 'android-chromium' : 'other';
  if (firefox) return 'desktop-firefox';
  if (chromium) return 'desktop-chromium';
  if (/Macintosh/.test(ua) && /Safari\//.test(ua)) return 'mac-safari';
  return 'other';
}

// Lucide (ISC) icons inlined at build time. Add a name here to use it.
import i0 from 'lucide-static/icons/book-open.svg?raw';
import i1 from 'lucide-static/icons/briefcase.svg?raw';
import i2 from 'lucide-static/icons/code.svg?raw';
import i3 from 'lucide-static/icons/graduation-cap.svg?raw';
import i4 from 'lucide-static/icons/clapperboard.svg?raw';
import i5 from 'lucide-static/icons/wallet.svg?raw';
import i6 from 'lucide-static/icons/utensils.svg?raw';
import i7 from 'lucide-static/icons/gamepad-2.svg?raw';
import i8 from 'lucide-static/icons/pen-tool.svg?raw';
import i9 from 'lucide-static/icons/heart-pulse.svg?raw';
import i10 from 'lucide-static/icons/baby.svg?raw';
import i11 from 'lucide-static/icons/sofa.svg?raw';
import i12 from 'lucide-static/icons/newspaper.svg?raw';
import i13 from 'lucide-static/icons/stethoscope.svg?raw';
import i14 from 'lucide-static/icons/music.svg?raw';
import i15 from 'lucide-static/icons/compass.svg?raw';
import i16 from 'lucide-static/icons/radio.svg?raw';
import i17 from 'lucide-static/icons/camera.svg?raw';
import i18 from 'lucide-static/icons/check-square.svg?raw';
import i19 from 'lucide-static/icons/library.svg?raw';
import i20 from 'lucide-static/icons/shopping-bag.svg?raw';
import i21 from 'lucide-static/icons/message-circle.svg?raw';
import i22 from 'lucide-static/icons/trophy.svg?raw';
import i23 from 'lucide-static/icons/plane.svg?raw';
import i24 from 'lucide-static/icons/wrench.svg?raw';
import i25 from 'lucide-static/icons/cloud-sun.svg?raw';
import i26 from 'lucide-static/icons/house.svg?raw';
import i27 from 'lucide-static/icons/layout-grid.svg?raw';
import i28 from 'lucide-static/icons/user.svg?raw';
import i29 from 'lucide-static/icons/share.svg?raw';
import i30 from 'lucide-static/icons/ellipsis-vertical.svg?raw';
import i31 from 'lucide-static/icons/download.svg?raw';
import i32 from 'lucide-static/icons/external-link.svg?raw';
import i33 from 'lucide-static/icons/x.svg?raw';
import i34 from 'lucide-static/icons/chevron-left.svg?raw';
import i35 from 'lucide-static/icons/chevron-right.svg?raw';
import i36 from 'lucide-static/icons/globe.svg?raw';
import i37 from 'lucide-static/icons/log-out.svg?raw';
import i38 from 'lucide-static/icons/shield-check.svg?raw';
import i39 from 'lucide-static/icons/circle-check.svg?raw';
import i40 from 'lucide-static/icons/octagon-alert.svg?raw';
import i41 from 'lucide-static/icons/triangle-alert.svg?raw';
import i42 from 'lucide-static/icons/lightbulb.svg?raw';
import i43 from 'lucide-static/icons/search.svg?raw';
import i44 from 'lucide-static/icons/plus.svg?raw';
import i45 from 'lucide-static/icons/cloud-off.svg?raw';
import i46 from 'lucide-static/icons/square-arrow-up.svg?raw';
import i47 from 'lucide-static/icons/monitor.svg?raw';
import i48 from 'lucide-static/icons/smartphone.svg?raw';
import i49 from 'lucide-static/icons/arrow-up-right.svg?raw';
import i50 from 'lucide-static/icons/chevron-down.svg?raw';
import i51 from 'lucide-static/icons/check.svg?raw';
import i52 from 'lucide-static/icons/copy.svg?raw';
import i53 from 'lucide-static/icons/shield-alert.svg?raw';
import i54 from 'lucide-static/icons/refresh-cw.svg?raw';
import i55 from 'lucide-static/icons/cookie.svg?raw';
import i56 from 'lucide-static/icons/bot.svg?raw';
import i57 from 'lucide-static/icons/terminal.svg?raw';
import i58 from 'lucide-static/icons/database.svg?raw';
import i59 from 'lucide-static/icons/image.svg?raw';
const raw: Record<string, string> = {
  'book-open': i0,
  'briefcase': i1,
  'code': i2,
  'graduation-cap': i3,
  'clapperboard': i4,
  'wallet': i5,
  'utensils': i6,
  'gamepad-2': i7,
  'pen-tool': i8,
  'heart-pulse': i9,
  'baby': i10,
  'sofa': i11,
  'newspaper': i12,
  'stethoscope': i13,
  'music': i14,
  'compass': i15,
  'radio': i16,
  'camera': i17,
  'check-square': i18,
  'library': i19,
  'shopping-bag': i20,
  'message-circle': i21,
  'trophy': i22,
  'plane': i23,
  'wrench': i24,
  'cloud-sun': i25,
  'house': i26,
  'layout-grid': i27,
  'user': i28,
  'share': i29,
  'ellipsis-vertical': i30,
  'download': i31,
  'external-link': i32,
  'x': i33,
  'chevron-left': i34,
  'chevron-right': i35,
  'globe': i36,
  'log-out': i37,
  'shield-check': i38,
  'circle-check': i39,
  'octagon-alert': i40,
  'triangle-alert': i41,
  'lightbulb': i42,
  'search': i43,
  'plus': i44,
  'cloud-off': i45,
  'square-arrow-up': i46,
  'monitor': i47,
  'smartphone': i48,
  'arrow-up-right': i49,
  'chevron-down': i50,
  'check': i51,
  'copy': i52,
  'shield-alert': i53,
  'refresh-cw': i54,
  'cookie': i55,
  'bot': i56,
  'terminal': i57,
  'database': i58,
  'image': i59,
};

export type IconName = string;

/** Returns inline SVG markup sized by CSS (width/height set from `size`). */
export function icon(name: IconName, size = 24, strokeWidth = 2): string {
  const src = raw[name];
  if (!src) throw new Error(`Unknown icon: ${name}`);
  return src
    .replace(/<!--[\s\S]*?-->/g, '')
    // Strip size/class only from the root <svg> tag: inner <rect> elements need their own width/height.
    .replace(/<svg[^>]*>/, (tag) => tag.replace(/\s(width|height|class)="[^"]*"/g, ''))
    .replace('<svg', `<svg width="${size}" height="${size}" aria-hidden="true" focusable="false"`)
    .replace(/stroke-width="[^"]*"/, `stroke-width="${strokeWidth}"`);
}

const CATEGORY_ICONS: Record<string, string> = {
  books: 'book-open', business: 'briefcase', 'developer-tools': 'code', education: 'graduation-cap',
  entertainment: 'clapperboard', finance: 'wallet', 'food-drink': 'utensils', games: 'gamepad-2',
  'graphics-design': 'pen-tool', 'health-fitness': 'heart-pulse', kids: 'baby', lifestyle: 'sofa',
  'magazines-newspapers': 'newspaper', medical: 'stethoscope', music: 'music', navigation: 'compass',
  news: 'radio', 'photo-video': 'camera', productivity: 'check-square', reference: 'library',
  shopping: 'shopping-bag', 'social-networking': 'message-circle', sports: 'trophy', travel: 'plane',
  utilities: 'wrench', weather: 'cloud-sun',
};
export function categoryIcon(id: string): string {
  return id.startsWith('games-') ? 'gamepad-2' : CATEGORY_ICONS[id] ?? 'library';
}

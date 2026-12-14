/** @file fuxiArt.ts — The one source of Fuxi, the baby-fox postman: SVG text for the 5 moods in 3 looks (15 gallery variants) and for the app icon. No imports, so the icon script can read it too. */

/** Poses of the 15 app areas (gallery order), plus "guard" (lock screen) and "sad" (errors). */
export type FuxiMood =
  | 'hero' | 'scan' | 'reading' | 'deadline' | 'reply' | 'sort' | 'done' | 'bike' | 'mailbox' | 'horn' | 'archive' | 'express' | 'giro' | 'help' | 'appicon'
  | 'guard' | 'sad';
/** Plain, or on a soft cream tile (gallery and downloads). */
export type FuxiLook = 'pure' | 'tile';

/** The 15 gallery poses in the order of the design sheet. */
export const FUXI_MOODS: readonly FuxiMood[] = ['hero', 'scan', 'reading', 'deadline', 'reply', 'sort', 'done', 'bike', 'mailbox', 'horn', 'archive', 'express', 'giro', 'help', 'appicon'];

export const FOX_ORANGE = '#F26B1D';
export const FOX_NAVY = '#1F2A44';
const CREAM = '#FFF4EA';
const TILE = '#FFE9D6';
const EAR_INNER = '#FFC7A6';
const CHEEK = '#FF9E80';
const CAP = '#2E6BD9';
const CAP_DARK = '#1F4FB0';
const BAG = '#FFC83D';
const BAG_DARK = '#E0A21A';
const GREEN = '#2BB673';
const RED = '#E5484D';
const WOOD = '#B9773E';
const TEAR = '#7CC4F0';

/** Spoken description of each drawing (screen readers and the gallery). */
export const FUXI_LABEL: Record<FuxiMood, string> = {
  hero: 'Fuxi bringt deinen Brief',
  scan: 'Fuxi scannt einen Brief',
  reading: 'Fuxi liest deinen Brief',
  deadline: 'Fuxi hat die Frist im Blick',
  reply: 'Fuxi schreibt die Antwort',
  sort: 'Fuxi sortiert die Post',
  done: 'Fuxi freut sich: alles erledigt',
  bike: 'Fuxi fährt auf dem Postrad',
  mailbox: 'Fuxi wirft einen Brief ein',
  horn: 'Fuxi bläst das Posthorn',
  archive: 'Fuxi trägt das Archiv',
  express: 'Fuxi fliegt als Eilpost',
  giro: 'Fuxi prüft den GiroCode',
  help: 'Fuxi hilft und berät',
  appicon: 'Fuxpost App-Icon',
  guard: 'Fuxi hält Wache',
  sad: 'Fuxi ist traurig',
};

/** Short names for the gallery (numbered like the design sheet). */
export const FUXI_NAME: Record<FuxiMood, string> = {
  hero: 'Postbote unterwegs', scan: 'Brief scannen', reading: 'Brief verstehen', deadline: 'Frist im Blick', reply: 'Brief beantworten', sort: 'Post sortieren', done: 'Alles erledigt!',
  bike: 'Auf dem Postrad', mailbox: 'Brief einwerfen', horn: 'Posthorn blasen', archive: 'Im Archiv', express: 'Eilpost fliegen', giro: 'GiroCode prüfen', help: 'Beratung & Hilfe', appicon: 'App-Icon',
  guard: 'Wache', sad: 'Traurig',
};

const CLOSED_EYES: readonly FuxiMood[] = ['guard', 'done', 'horn'];
const OPEN_SMILE: readonly FuxiMood[] = ['done', 'bike', 'express', 'appicon'];
const NO_BAG: readonly FuxiMood[] = ['deadline', 'reply', 'sort', 'bike', 'mailbox', 'express', 'giro', 'help', 'appicon'];

const eyes = (mood: FuxiMood): string => {
  if (CLOSED_EYES.includes(mood)) {
    return `<path d="M 44 90 Q 54 80 64 90" fill="none" stroke="${FOX_NAVY}" stroke-width="4" stroke-linecap="round"/>`
      + `<path d="M 96 90 Q 106 80 116 90" fill="none" stroke="${FOX_NAVY}" stroke-width="4" stroke-linecap="round"/>`;
  }
  // Calm, half-lidded eyes: an attentive, trustworthy look.
  const eye = (cx: number) => `<ellipse cx="${cx}" cy="90" rx="6.8" ry="6.4" fill="${FOX_NAVY}"/><circle cx="${cx + 2.4}" cy="88" r="2.2" fill="#FFFFFF"/><path d="M ${cx - 8} 86 Q ${cx} 79 ${cx + 8} 86" fill="none" stroke="${FOX_NAVY}" stroke-width="3" stroke-linecap="round"/>`;
  return eye(54) + eye(106);
};

/** Thin round glasses (wise) and gently raised brows (kind); sad Fuxi gets worried brows and a tear. */
const faceDetails = (mood: FuxiMood): string => {
  const glasses = `<circle cx="54" cy="90" r="15" fill="#FFFFFF" fill-opacity="0.28" stroke="${FOX_NAVY}" stroke-width="2.8"/><circle cx="106" cy="90" r="15" fill="#FFFFFF" fill-opacity="0.28" stroke="${FOX_NAVY}" stroke-width="2.8"/><path d="M 69 88 Q 80 83 91 88" fill="none" stroke="${FOX_NAVY}" stroke-width="2.8"/>`;
  if (mood === 'sad') {
    return glasses + `<path d="M 40 74 L 66 64" fill="none" stroke="${FOX_NAVY}" stroke-width="3.4" stroke-linecap="round"/><path d="M 120 74 L 94 64" fill="none" stroke="${FOX_NAVY}" stroke-width="3.4" stroke-linecap="round"/>`
      + `<path d="M 60 106 C 56 112, 56 117, 60 119 C 64 117, 64 112, 60 106 Z" fill="${TEAR}"/>`;
  }
  return glasses + `<path d="M 40 70 Q 54 62 68 69" fill="none" stroke="${FOX_NAVY}" stroke-width="3.2" stroke-linecap="round"/><path d="M 92 69 Q 106 62 120 70" fill="none" stroke="${FOX_NAVY}" stroke-width="3.2" stroke-linecap="round"/>`;
};

const mouth = (mood: FuxiMood): string => {
  if (mood === 'sad') return `<path d="M 71 131 Q 80 124 89 131" fill="none" stroke="${FOX_NAVY}" stroke-width="3" stroke-linecap="round"/>`;
  if (OPEN_SMILE.includes(mood)) return `<path d="M 70 122 Q 80 136 90 122 Z" fill="${FOX_NAVY}" stroke="${FOX_NAVY}" stroke-width="2.2" stroke-linejoin="round"/>`;
  return `<path d="M 70 123 Q 80 131 90 123" fill="none" stroke="${FOX_NAVY}" stroke-width="3" stroke-linecap="round"/>`;
};

const paw = (cx: number, cy: number): string => `<ellipse cx="${cx}" cy="${cy}" rx="7.5" ry="6.5" fill="${FOX_ORANGE}"/><ellipse cx="${cx}" cy="${cy + 1.5}" rx="3.2" ry="2.6" fill="${EAR_INNER}"/>`;

const sparkle = (cx: number, cy: number, r: number): string => `<path d="M ${cx} ${cy - r} Q ${cx} ${cy} ${cx + r} ${cy} Q ${cx} ${cy} ${cx} ${cy + r} Q ${cx} ${cy} ${cx - r} ${cy} Q ${cx} ${cy} ${cx} ${cy - r} Z" fill="${BAG}"/>`;

const envelope = (x: number, y: number, w: number, h: number): string =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${h / 6}" fill="${CREAM}" stroke="${FOX_NAVY}" stroke-width="2.5"/>`
  + `<path d="M ${x + 4} ${y + h * 0.22} L ${x + w / 2} ${y + h * 0.62} L ${x + w - 4} ${y + h * 0.22}" fill="none" stroke="${FOX_ORANGE}" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/>`;

const sheet = (x: number, y: number, w: number, h: number): string =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="4" fill="#FFFFFF" stroke="${FOX_NAVY}" stroke-width="2.5"/>`
  + `<path d="M ${x + 7} ${y + 10} H ${x + w - 7} M ${x + 7} ${y + 18} H ${x + w - 7} M ${x + 7} ${y + 26} H ${x + w - 16}" stroke="${FOX_ORANGE}" stroke-width="3" stroke-linecap="round"/>`;

const tickBadge = (cx: number, cy: number, r: number): string =>
  `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${GREEN}" stroke="#FFFFFF" stroke-width="4"/><path d="M ${cx - r * 0.5} ${cy} l ${r * 0.37} ${r * 0.37} l ${r * 0.73} -${r * 0.73}" fill="none" stroke="#FFFFFF" stroke-width="4.6" stroke-linecap="round" stroke-linejoin="round"/>`;

const note = (x: number, y: number): string =>
  `<circle cx="${x}" cy="${y + 12}" r="4.2" fill="${FOX_NAVY}"/><path d="M ${x + 4} ${y + 12} V ${y} q 7 1 8 8" fill="none" stroke="${FOX_NAVY}" stroke-width="2.6" stroke-linecap="round"/>`;

const binder = (x: number, y: number, w: number, color: string): string =>
  `<rect x="${x}" y="${y}" width="${w}" height="11" rx="2.5" fill="${color}" stroke="${FOX_NAVY}" stroke-width="2"/><rect x="${x + w - 12}" y="${y + 3}" width="9" height="5" rx="1" fill="${CREAM}"/>`;

const folder = (x: number, color: string): string =>
  `<rect x="${x}" y="130" width="22" height="9" rx="3" fill="${color}"/><rect x="${x}" y="134" width="48" height="32" rx="5" fill="${color}" stroke="${FOX_NAVY}" stroke-width="2.2"/><path d="M ${x + 12} 148 H ${x + 36} M ${x + 12} 155 H ${x + 30}" stroke="#FFFFFF" stroke-width="3" stroke-linecap="round"/>`;

const qr = (x: number, y: number): string => {
  const finder = (fx: number, fy: number) => `<rect x="${fx}" y="${fy}" width="10" height="10" fill="${FOX_NAVY}"/><rect x="${fx + 2.5}" y="${fy + 2.5}" width="5" height="5" fill="#FFFFFF"/><rect x="${fx + 4}" y="${fy + 4}" width="2" height="2" fill="${FOX_NAVY}"/>`;
  return finder(x, y) + finder(x + 16, y) + finder(x, y + 16) + `<path d="M ${x + 16} ${y + 17} h 4 v 4 h -4 z M ${x + 22} ${y + 21} h 4 v 4 h -4 z M ${x + 17} ${y + 24} h 3 v 3 h -3 z" fill="${FOX_NAVY}"/>`;
};

/** What Fuxi holds, shows or sits at; drawn over the body. */
const prop = (mood: FuxiMood): string => {
  switch (mood) {
    case 'hero': return `<g transform="rotate(-9 44 142)">${envelope(18, 126, 52, 34)}</g>${paw(24, 152)}${paw(64, 156)}`;
    case 'scan': return `<path d="M 29 112 L 20 100 M 29 112 L 32 96 M 29 112 L 44 102" stroke="${CAP}" stroke-width="3.4" stroke-linecap="round"/>${sparkle(14, 84, 7)}`
      + `<rect x="12" y="118" width="32" height="46" rx="7" fill="${FOX_NAVY}"/><rect x="16" y="123" width="24" height="32" rx="3" fill="#9AD7F5"/><path d="M 20 131 V 127 H 24 M 36 127 H 40 V 131 M 20 147 V 151 H 24 M 36 151 H 40 V 147" fill="none" stroke="#FFFFFF" stroke-width="2.2" stroke-linecap="round"/>${paw(14, 156)}${paw(42, 158)}`;
    case 'reading': return `<g transform="rotate(-6 40 142)">${sheet(20, 124, 42, 40)}</g>${paw(24, 156)}${paw(60, 158)}${sparkle(142, 40, 9)}`;
    case 'deadline': return `<path d="M 12 128 Q 12 122 18 122 H 50 Q 56 122 56 128 V 136 H 12 Z" fill="${RED}"/><rect x="12" y="122" width="44" height="42" rx="6" fill="none" stroke="${FOX_NAVY}" stroke-width="2.5"/><rect x="12" y="136" width="44" height="28" fill="#FFFFFF"/><rect x="12" y="122" width="44" height="42" rx="6" fill="none" stroke="${FOX_NAVY}" stroke-width="2.5"/>`
      + `<path d="M 26 141 L 30 138 V 158 M 48 138 L 38 151 H 52 M 47 145 V 158" fill="none" stroke="${FOX_NAVY}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>${paw(14, 158)}`
      + `<circle cx="122" cy="146" r="15" fill="#FFFFFF" stroke="${FOX_NAVY}" stroke-width="3"/><path d="M 122 146 V 137 M 122 146 L 129 150" stroke="${FOX_NAVY}" stroke-width="3" stroke-linecap="round"/><circle cx="111" cy="130" r="5.5" fill="${RED}"/><circle cx="133" cy="130" r="5.5" fill="${RED}"/><path d="M 108 124 L 104 120 M 136 124 L 140 120" stroke="${RED}" stroke-width="2.6" stroke-linecap="round"/>`;
    case 'reply': return `<rect x="0" y="144" width="160" height="22" fill="${WOOD}"/><rect x="0" y="144" width="160" height="5" fill="#D79458"/><path d="M 38 150 H 104 L 110 162 H 32 Z" fill="#FFFFFF" stroke="${FOX_NAVY}" stroke-width="2.2"/>`
      + `<path d="M 100 126 L 66 150" stroke="${BAG}" stroke-width="7" stroke-linecap="round"/><path d="M 64 151 L 58 155" stroke="${FOX_NAVY}" stroke-width="5" stroke-linecap="round"/><path d="M 104 124 L 101 126" stroke="${CHEEK}" stroke-width="7" stroke-linecap="round"/>${paw(100, 140)}${paw(52, 146)}`;
    case 'sort': return `${folder(6, '#3B82F6')}${folder(56, GREEN)}${folder(106, BAG)}<g transform="rotate(8 76 128)">${envelope(58, 116, 36, 24)}</g>${paw(56, 132)}${paw(98, 132)}`;
    case 'done': return `<g transform="rotate(-6 40 142)">${sheet(18, 124, 42, 40)}</g>${paw(24, 156)}${paw(58, 158)}${tickBadge(60, 124, 14)}${sparkle(142, 44, 9)}${sparkle(14, 56, 6)}`;
    case 'bike': return `<circle cx="34" cy="146" r="19" fill="none" stroke="${FOX_NAVY}" stroke-width="4"/><circle cx="126" cy="146" r="19" fill="none" stroke="${FOX_NAVY}" stroke-width="4"/>`
      + `<path d="M 34 146 L 62 132 L 84 146 L 34 146 M 62 132 L 108 128 L 84 146 M 108 128 L 126 146" fill="none" stroke="${BAG_DARK}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><path d="M 106 126 L 118 122" stroke="${FOX_NAVY}" stroke-width="4" stroke-linecap="round"/>`
      + `<path d="M 116 124 h 36 l -4 20 h -28 z" fill="${WOOD}" stroke="${FOX_NAVY}" stroke-width="2.4"/><rect x="122" y="116" width="14" height="10" rx="2" fill="${CREAM}" stroke="${FOX_NAVY}" stroke-width="2"/><rect x="136" y="113" width="12" height="12" rx="2" fill="#FFFFFF" stroke="${FOX_NAVY}" stroke-width="2"/>${paw(108, 128)}`;
    case 'mailbox': return `<rect x="124" y="140" width="9" height="26" fill="#8A5A2B"/><path d="M 100 142 V 128 C 100 112, 154 112, 154 128 V 142 Z" fill="${BAG}" stroke="${BAG_DARK}" stroke-width="2.5"/><rect x="108" y="130" width="38" height="4.5" rx="2" fill="${FOX_NAVY}"/><circle cx="127" cy="141" r="0" fill="none"/>`
      + `<g transform="rotate(-18 88 134)">${envelope(66, 124, 38, 24)}</g>${paw(74, 142)}`;
    case 'horn': return `<g transform="translate(0 14)"><path d="M 74 104 L 26 86 C 14 96, 14 118, 26 128 L 74 114 Z" fill="${BAG}" stroke="${BAG_DARK}" stroke-width="3" stroke-linejoin="round"/><ellipse cx="26" cy="107" rx="8" ry="21" fill="${BAG_DARK}"/><ellipse cx="25" cy="107" rx="4.5" ry="14" fill="#FFF1B8"/>${paw(56, 126)}</g>${note(140, 18)}${note(150, 46)}`;
    case 'archive': return `${binder(10, 152, 78, GREEN)}${binder(14, 141, 72, '#3B82F6')}${binder(8, 130, 80, RED)}${binder(16, 119, 70, BAG)}${paw(12, 148)}${paw(90, 150)}`;
    case 'express': return `<path d="M 0 146 H 16 M 6 156 H 26 M 2 136 H 12" stroke="${CAP}" stroke-width="3.2" stroke-linecap="round" opacity="0.6"/><path d="M 30 140 L 158 118 L 100 164 L 92 148 Z" fill="#FFFFFF" stroke="${FOX_NAVY}" stroke-width="2.6" stroke-linejoin="round"/><path d="M 158 118 L 92 148 M 92 148 L 100 164 L 112 152" fill="none" stroke="${FOX_NAVY}" stroke-width="2.4" stroke-linejoin="round"/><path d="M 92 148 L 100 164 L 112 152 Z" fill="#DCE6F5"/>`;
    case 'giro': return `<rect x="8" y="122" width="56" height="42" rx="4" fill="#FFFFFF" stroke="${FOX_NAVY}" stroke-width="2.5"/>${qr(14, 128)}<path d="M 42 130 H 58 M 42 138 H 58 M 42 146 H 54" stroke="${FOX_ORANGE}" stroke-width="3" stroke-linecap="round"/>${paw(12, 160)}`
      + `<circle cx="118" cy="142" r="16" fill="${BAG}" stroke="${BAG_DARK}" stroke-width="3"/><circle cx="118" cy="142" r="10" fill="none" stroke="${BAG_DARK}" stroke-width="2"/><path d="M 123 137 C 112 134, 112 150, 123 147 M 110 140 H 120 M 110 145 H 120" fill="none" stroke="${BAG_DARK}" stroke-width="2.4" stroke-linecap="round"/>${paw(104, 158)}`;
    case 'help': return `<path d="M 6 134 Q 30 126 56 136 V 162 Q 30 154 6 162 Z" fill="${CREAM}" stroke="${FOX_NAVY}" stroke-width="2.5" stroke-linejoin="round"/><path d="M 56 136 Q 82 126 106 134 V 160 Q 82 154 56 162 Z" fill="#FFFFFF" stroke="${FOX_NAVY}" stroke-width="2.5" stroke-linejoin="round"/><path d="M 14 144 Q 30 140 48 146 M 64 144 Q 82 140 98 144 M 64 151 Q 82 147 98 151" fill="none" stroke="${FOX_ORANGE}" stroke-width="2.6" stroke-linecap="round"/>${paw(12, 152)}${paw(100, 148)}`
      + `<circle cx="144" cy="24" r="15" fill="#FFFFFF" stroke="${FOX_NAVY}" stroke-width="2.6"/><path d="M 138 20 C 138 11, 151 11, 151 19 C 151 24, 144 24, 144 30" fill="none" stroke="${CAP}" stroke-width="3.2" stroke-linecap="round"/><circle cx="144" cy="35" r="1.8" fill="${CAP}"/>`;
    case 'guard': return tickBadge(34, 140, 19);
    default: return '';
  }
};

/** Fuxi without background on a 160 × 160 grid: an adult, wise fox with a gentle smile. */
const fox = (mood: FuxiMood): string => {
  const ears = `<path d="M 24 80 C 14 54, 20 28, 30 6 C 46 12, 62 30, 68 56 Z" fill="${FOX_ORANGE}"/><path d="M 136 80 C 146 54, 140 28, 130 6 C 114 12, 98 30, 92 56 Z" fill="${FOX_ORANGE}"/>`
    + `<path d="M 30 62 C 26 46, 29 30, 33 20 C 42 26, 51 38, 55 52 Z" fill="#5B2A12"/><path d="M 130 62 C 134 46, 131 30, 127 20 C 118 26, 109 38, 105 52 Z" fill="#5B2A12"/>`;
  const body = `<path d="M 20 164 C 20 140, 50 128, 80 128 C 110 128, 140 140, 140 164 Z" fill="${CAP}"/>`
    + `<path d="M 62 130 L 80 152 L 98 130 Z" fill="${CREAM}"/><path d="M 74 132 L 80 138 L 86 132 Z" fill="${FOX_NAVY}"/>`
    + (NO_BAG.includes(mood) ? '' : `<path d="M 46 134 L 60 129 L 130 160 L 112 166 Z" fill="${BAG_DARK}"/>`)
    + (NO_BAG.includes(mood) ? '' : `<rect x="96" y="136" width="44" height="30" rx="7" fill="${BAG}" stroke="${BAG_DARK}" stroke-width="2.5"/><path d="M 96 143 Q 118 154 140 143" fill="none" stroke="${BAG_DARK}" stroke-width="2.5"/><circle cx="118" cy="151" r="3.4" fill="${FOX_NAVY}"/>`);
  const head = `<path d="M 22 82 C 22 58, 48 46, 80 46 C 112 46, 138 58, 138 82 C 138 104, 110 124, 80 136 C 50 124, 22 104, 22 82 Z" fill="${FOX_ORANGE}"/>`
    + `<path d="M 24 88 C 42 84, 64 96, 80 112 C 96 96, 118 84, 136 88 C 130 108, 106 126, 80 136 C 54 126, 30 108, 24 88 Z" fill="${CREAM}"/>`
    + `<path d="M 24 88 L 12 96 L 26 100 Z M 136 88 L 148 96 L 134 100 Z" fill="${CREAM}"/>`
    + eyes(mood) + faceDetails(mood)
    + `<ellipse cx="80" cy="115" rx="6.5" ry="4.4" fill="${FOX_NAVY}"/>` + mouth(mood);
  const cap = `<path d="M 40 58 C 38 30, 58 20, 80 20 C 102 20, 122 30, 120 58 Z" fill="${CAP}"/>`
    + `<path d="M 36 50 Q 80 60 124 50 L 124 62 Q 80 72 36 62 Z" fill="${CAP_DARK}"/>`
    + `<rect x="68" y="30" width="24" height="16" rx="3.5" fill="${CREAM}" stroke="${FOX_NAVY}" stroke-width="2"/><path d="M 71 33.5 L 80 40 L 89 33.5" fill="none" stroke="${FOX_ORANGE}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>`;
  return ears + body + head + cap + prop(mood);
};

/**
 * One drawing as SVG text.
 * @param mood Which drawing. @param look Plain, or on a soft cream tile.
 */
export const fuxiSvg = (mood: FuxiMood, look: FuxiLook = 'pure'): string => {
  const open = `<svg xmlns="http://www.w3.org/2000/svg" width="160" height="160" viewBox="0 0 160 160" role="img" aria-label="${FUXI_LABEL[mood]}">`;
  if (mood === 'appicon') {
    return `${open}<defs><clipPath id="fuxi-clip"><rect width="160" height="160" rx="36"/></clipPath></defs><rect width="160" height="160" rx="36" fill="${CREAM}" stroke="${FOX_ORANGE}" stroke-width="6"/>`
      + `<g clip-path="url(#fuxi-clip)"><g transform="translate(-12 -6) scale(1.15)">${fox(mood)}</g></g><circle cx="128" cy="128" r="22" fill="${FOX_NAVY}" stroke="#FFFFFF" stroke-width="4"/><g transform="translate(112 118)">${envelope(0, 0, 32, 22).replace(`fill="${CREAM}" stroke="${FOX_NAVY}" stroke-width="2.5"`, 'fill="#FFFFFF" stroke="none"')}</g></svg>`;
  }
  if (look === 'tile') {
    return `${open}<defs><clipPath id="fuxi-clip"><rect width="160" height="160" rx="30"/></clipPath></defs><rect width="160" height="160" rx="30" fill="${TILE}"/><g clip-path="url(#fuxi-clip)"><g transform="translate(8 6) scale(0.9)">${fox(mood)}</g></g></svg>`;
  }
  return `${open}${fox(mood)}</svg>`;
};

/** One entry of the gallery. */
export type GalleryItem = { id: string; mood: FuxiMood; look: FuxiLook; title: string; svg: string };

/** All 15 drawings, numbered like the design sheet. */
export const FUXI_GALLERY: readonly GalleryItem[] = FUXI_MOODS.map((mood, i) => ({
  id: `fuxi-${mood}`,
  mood,
  look: 'tile' as const,
  title: `${i + 1}. ${FUXI_NAME[mood]}`,
  svg: fuxiSvg(mood, 'tile'),
}));

/**
 * The app icon: Fuxi on a 1024 × 1024 canvas.
 * @param options background = cream square (false = transparent, for the Android foreground); scale = share of the canvas the fox covers.
 */
export const appIconSvg = ({ background, scale }: { background: boolean; scale: number }): string => {
  const k = (1024 * scale) / 160;
  // The drawing's visible content spans x 4–150 and y 14–166: centre that box on the canvas.
  const x = 512 - 77 * k;
  const y = 512 - 90 * k;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">`
    + (background ? `<rect width="1024" height="1024" fill="${CREAM}"/>` : '')
    + `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${k.toFixed(4)})">${fox('hero')}</g></svg>`;
};

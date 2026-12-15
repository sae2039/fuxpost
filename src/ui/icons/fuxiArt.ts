/** @file fuxiArt.ts — The one source of Fuxi, the baby-fox postman: SVG text for the 5 moods in 3 looks (15 gallery variants) and for the app icon. No imports, so the icon script can read it too. */

/** Poses of the 15 app areas (gallery order), plus "guard" (lock screen) and "sad" (errors). */
export type FuxiMood =
  | 'hero' | 'scan' | 'reading' | 'deadline' | 'reply' | 'sort' | 'done' | 'bike' | 'mailbox' | 'horn' | 'archive' | 'express' | 'giro' | 'help' | 'appicon'
  | 'guard' | 'sad';
/** Plain, or on a soft cream tile (gallery and downloads). */
export type FuxiLook = 'pure' | 'tile';

/** The 15 gallery poses in the order of the design sheet. */
export const FUXI_MOODS: readonly FuxiMood[] = ['hero', 'scan', 'reading', 'deadline', 'reply', 'sort', 'done', 'bike', 'mailbox', 'horn', 'archive', 'express', 'giro', 'help', 'appicon'];

const FOX_ORANGE = '#F26B1D';
const FOX_NAVY = '#1F2A44';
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
const STAMP_BG = '#2A3558';
const CYAN = '#5AD1FF';
const FUR_LIGHT = '#FF9A54';
const FUR_DARK = '#C24A0C';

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
const FUXI_NAME: Record<FuxiMood, string> = {
  hero: 'Postbote unterwegs', scan: 'Brief scannen', reading: 'Brief verstehen', deadline: 'Frist im Blick', reply: 'Brief beantworten', sort: 'Post sortieren', done: 'Alles erledigt!',
  bike: 'Auf dem Postrad', mailbox: 'Brief einwerfen', horn: 'Posthorn blasen', archive: 'Im Archiv', express: 'Eilpost fliegen', giro: 'GiroCode prüfen', help: 'Beratung & Hilfe', appicon: 'App-Icon',
  guard: 'Wache', sad: 'Traurig',
};

const CLOSED_EYES: readonly FuxiMood[] = ['guard', 'done', 'horn'];
const OPEN_SMILE: readonly FuxiMood[] = ['done', 'bike', 'express', 'appicon'];
const NO_BAG: readonly FuxiMood[] = ['deadline', 'reply', 'sort', 'bike', 'mailbox', 'express', 'giro', 'help', 'appicon'];

/** Round shapes of the Nr. 31 head: ears, inner ears, head, cream muzzle (same grid as the old head, 160 × 160). */
const EAR_L = 'M30 74 C24 50 26 26 30 12 C46 20 62 34 70 50Z';
const EAR_R = 'M130 74 C136 50 134 26 130 12 C114 20 98 34 90 50Z';
const INNER_L = 'M37 62 C35 46 36 34 38 26 C47 31 55 39 59 49Z';
const INNER_R = 'M123 62 C125 46 124 34 122 26 C113 31 105 39 101 49Z';
const HEAD = 'M80 46 C58 46 40 56 28 76 C20 90 14 98 10 104 C26 106 34 108 40 114 C50 130 66 140 80 140 C94 140 110 130 120 114 C126 108 134 106 150 104 C146 98 140 90 132 76 C120 56 102 46 80 46Z';
const MUZZLE = 'M12 104 C34 100 60 102 80 116 C100 102 126 100 148 104 C142 107 128 108 120 114 C110 130 94 140 80 140 C66 140 50 130 40 114 C32 108 18 107 12 104Z';

/** Big friendly eyes with a highlight; closed ones are happy arcs. */
const eyes = (mood: FuxiMood): string => {
  if (CLOSED_EYES.includes(mood)) {
    return `<path d="M47 92 Q56 81 65 92" fill="none" stroke="${FOX_NAVY}" stroke-width="4.2" stroke-linecap="round"/><path d="M95 92 Q104 81 113 92" fill="none" stroke="${FOX_NAVY}" stroke-width="4.2" stroke-linecap="round"/>`;
  }
  const eye = (x: number) => `<circle cx="${x}" cy="90" r="8.5" fill="${FOX_NAVY}"/><circle cx="${x + 3.2}" cy="86.8" r="3" fill="#fff"/><circle cx="${x - 3}" cy="93.4" r="1.3" fill="#fff"/>`;
  return eye(56) + eye(104);
};

/** Soft brows and rosy cheeks; sad Fuxi gets raised inner brows and a tear. */
const faceDetails = (mood: FuxiMood): string => {
  if (mood === 'sad') {
    return `<path d="M45 82 Q56 80 67 72 M93 72 Q104 80 115 82" fill="none" stroke="${FOX_NAVY}" stroke-width="3.2" stroke-linecap="round"/><path d="M48 100 C44 106 44 111 48 113 C52 111 52 106 48 100 Z" fill="${TEAR}"/>`;
  }
  return `<ellipse cx="38" cy="106" rx="9" ry="5.5" fill="#FF8F7A" fill-opacity=".45"/><ellipse cx="122" cy="106" rx="9" ry="5.5" fill="#FF8F7A" fill-opacity=".45"/><path d="M45 77 Q56 71 67 76 M93 76 Q104 71 115 77" fill="none" stroke="${FOX_NAVY}" stroke-opacity=".75" stroke-width="3" stroke-linecap="round"/>`;
};

/** Nose line and a calm smile (open smile for the happy poses, a small frown for sad). */
const mouth = (mood: FuxiMood): string => {
  if (mood === 'sad') return `<path d="M80 114 V117 M70 125 Q80 118 90 125" fill="none" stroke="${FOX_NAVY}" stroke-width="3.2" stroke-linecap="round"/>`;
  if (OPEN_SMILE.includes(mood)) return `<path d="M63 116 Q80 142 97 116Z" fill="${FOX_NAVY}" stroke="${FOX_NAVY}" stroke-width="2" stroke-linejoin="round"/><path d="M71 130 Q80 124 89 130 Q80 138 71 130Z" fill="#FF7A8A"/>`;
  return `<path d="M80 114 V119 M69 120 Q80 131 91 120" fill="none" stroke="${FOX_NAVY}" stroke-width="3.2" stroke-linecap="round"/>`;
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
// fallow-ignore-next-line complexity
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

/** The round head of Nr. 31: ears, face, cream muzzle; shared by the mascot and the postcard icon. */
const roundHead = (mood: FuxiMood, withDetails: boolean): string =>
  `<path d="${EAR_L}" fill="${FOX_ORANGE}"/><path d="${EAR_R}" fill="${FUR_DARK}"/><path d="${INNER_L}" fill="${EAR_INNER}"/><path d="${INNER_R}" fill="${EAR_INNER}"/>`
  + `<path d="${HEAD}" fill="${FOX_ORANGE}"/><path d="${MUZZLE}" fill="${CREAM}"/>`
  + (withDetails ? faceDetails(mood) + eyes(mood) : '')
  + `<ellipse cx="80" cy="109" rx="7.5" ry="5.4" fill="${FOX_NAVY}"/><ellipse cx="78" cy="107.4" rx="2.4" ry="1.4" fill="#fff" fill-opacity=".55"/>`
  + (withDetails ? mouth(mood) : '');

/** The app icon: a postcard with the fox, a stamp with a heart and writing lines. */
const stamp = (): string => {
  const heart = `<path transform="translate(127 52) scale(.95)" d="M0 6 C-10 -2 -8 -12 0 -9 C8 -12 10 -2 0 6Z" fill="${CREAM}"/>`;
  return `<rect x="10" y="26" width="140" height="108" rx="7" fill="${CREAM}"/><path d="M84 40 V120" stroke="#E9D6C4" stroke-width="2.4" stroke-dasharray="4 4"/>`
    + `<g transform="translate(7 44) scale(.5)">${roundHead('appicon', true)}</g>`
    + `<path d="M96 80 H140 M96 94 H140 M96 108 H126" stroke="#9AA7C6" stroke-width="3" stroke-linecap="round"/>`
    + `<rect x="114" y="34" width="26" height="30" fill="${FOX_ORANGE}"/><rect x="117" y="37" width="20" height="24" fill="none" stroke="${CREAM}" stroke-width="1.6" stroke-dasharray="2.6 2"/>${heart}`
    + `<text x="118" y="126" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-weight="800" font-size="9" letter-spacing="1.5" fill="${FOX_NAVY}">FUXPOST</text>`;
};

/** Fuxi without background on a 160 × 160 grid: low-poly fox head in a dark postal jacket. */
const fox = (mood: FuxiMood): string => {
  const body = `<path d="M10 164 L26 140 L62 128 L80 150 L98 128 L134 140 L150 164 Z" fill="${FOX_NAVY}"/>`
    + `<path d="M62 128 L80 150 L98 128" fill="none" stroke="${FOX_ORANGE}" stroke-width="3" stroke-linejoin="round"/>`
    + `<path d="M66 130 L80 144 L94 130 L80 124 Z" fill="${CREAM}"/>`
    + `<path d="M26 140 L62 128 M134 140 L98 128" stroke="${CAP}" stroke-width="3" stroke-linecap="round"/>`
    + (NO_BAG.includes(mood) ? '' : `<path d="M40 138 L58 130 L132 162 L112 166 Z" fill="${CAP_DARK}"/>`)
    + (NO_BAG.includes(mood) ? '' : `<rect x="98" y="138" width="42" height="28" rx="5" fill="${CAP}" stroke="${FOX_ORANGE}" stroke-width="2.5"/><path d="M98 146 L119 154 L140 146" fill="none" stroke="${FOX_ORANGE}" stroke-width="2.5" stroke-linejoin="round"/>`);
  return body + roundHead(mood, true) + prop(mood);
};

/**
 * One drawing as SVG text.
 * @param mood Which drawing. @param look Plain, or on a soft cream tile.
 */
export const fuxiSvg = (mood: FuxiMood, look: FuxiLook = 'pure'): string => {
  const open = `<svg xmlns="http://www.w3.org/2000/svg" width="160" height="160" viewBox="0 0 160 160" role="img" aria-label="${FUXI_LABEL[mood]}">`;
  if (mood === 'appicon') return `${open}${stamp()}</svg>`;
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
  const k = (1024 * scale) / 148;
  const x = 512 - 80 * k;
  const y = 512 - 80 * k;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">`
    + (background ? `<rect width="1024" height="1024" fill="${STAMP_BG}"/>` : '')
    + `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${k.toFixed(4)})">${stamp()}</g></svg>`;
};

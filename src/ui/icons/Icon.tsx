/** @file Icon.tsx — The 2-px line icon system (24×24 grid, round caps) taken over from the demo. */
import React from 'react';
import Svg, { Path, Circle, Rect } from 'react-native-svg';
import { useDirection } from '../i18n';

type Shape =
  | { p: string }
  | { c: [number, number, number] }
  | { r: [number, number, number, number, number] };

/** Icon shapes: path d, circle [cx, cy, r] or rect [x, y, w, h, rx]. */
const ICONS = {
  home: [{ p: 'M4 10.8L12 4l8 6.8V20a1 1 0 0 1-1 1h-4.5v-5.5h-5V21H5a1 1 0 0 1-1-1z' }],
  archive: [{ p: 'M3 7.5A1.5 1.5 0 0 1 4.5 6h4.6l2 2.2h8.4A1.5 1.5 0 0 1 21 9.7v8.8a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 18.5z' }, { p: 'M8 14h8' }],
  scan: [{ p: 'M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2' }, { p: 'M7 12h10' }],
  camera: [{ p: 'M4 8.5h3l1.8-2.5h6.4L17 8.5h3A1.5 1.5 0 0 1 21.5 10v8.5A1.5 1.5 0 0 1 20 20H4a1.5 1.5 0 0 1-1.5-1.5V10A1.5 1.5 0 0 1 4 8.5z' }, { c: [12, 13.8, 3.4] }],
  write: [{ p: 'M4 20h4.2L19.4 8.8a1.5 1.5 0 0 0 0-2.1l-2.1-2.1a1.5 1.5 0 0 0-2.1 0L4 15.8z' }, { p: 'M13.5 6.5l4 4' }],
  user: [{ c: [12, 8.2, 3.8] }, { p: 'M4.5 20.2c1.6-3.6 4.3-5.4 7.5-5.4s5.9 1.8 7.5 5.4' }],
  search: [{ c: [11, 11, 6.5] }, { p: 'M20 20l-4.3-4.3' }],
  bell: [{ p: 'M6 16v-4.8a6 6 0 0 1 12 0V16l1.8 2H4.2z' }, { p: 'M10 21h4' }],
  sun: [{ c: [12, 12, 4] }, { p: 'M12 2.5v2.2M12 19.3v2.2M5.3 5.3l1.5 1.5M17.2 17.2l1.5 1.5M2.5 12h2.2M19.3 12h2.2M5.3 18.7l1.5-1.5M17.2 6.8l1.5-1.5' }],
  moon: [{ p: 'M20 14.5A8 8 0 1 1 9.5 4a6.4 6.4 0 0 0 10.5 10.5z' }],
  back: [{ p: 'M15 6l-6 6 6 6' }],
  chevronRight: [{ p: 'M9 6l6 6-6 6' }],
  close: [{ p: 'M6.5 6.5l11 11M17.5 6.5l-11 11' }],
  plus: [{ p: 'M12 5v14M5 12h14' }],
  check: [{ p: 'M5 12.5l4.6 4.6L19 7.5' }],
  fileText: [{ p: 'M6 3.5h8l4.5 4.5v11A1.5 1.5 0 0 1 17 20.5H6A1.5 1.5 0 0 1 4.5 19V5A1.5 1.5 0 0 1 6 3.5z' }, { p: 'M13.5 3.5V8.5h5M8 12h8M8 15.8h5.5' }],
  image: [{ r: [3.5, 4.5, 17, 15, 2.2] }, { c: [8.8, 9.5, 1.6] }, { p: 'M4 17l4.8-4.5 3.6 3.4 3.1-2.7 4.8 4.1' }],
  mail: [{ r: [3, 5, 18, 14, 2.2] }, { p: 'M4 6.5l8 6 8-6' }],
  printer: [{ p: 'M7 8V4h10v4' }, { r: [3.5, 8, 17, 8.5, 2] }, { r: [7, 14, 10, 6, 1] }],
  send: [{ p: 'M3.5 11.5L20.5 4l-6.2 16.5-3.3-6.7z' }, { p: 'M20.5 4L11 13.8' }],
  shield: [{ p: 'M12 3l7.5 3.2v5.4c0 4.6-3.1 7.9-7.5 9.4-4.4-1.5-7.5-4.8-7.5-9.4V6.2z' }, { p: 'M9 12.2l2.1 2.1 4.1-4.2' }],
  lock: [{ r: [5, 10.5, 14, 10, 2.4] }, { p: 'M8 10.5V7.5a4 4 0 0 1 8 0v3' }, { c: [12, 15.5, 1.2] }],
  fingerprint: [{ p: 'M7.5 8.5a4.8 4.8 0 0 1 9 0' }, { p: 'M6 12c0-3.5 2.7-6.2 6-6.2s6 2.7 6 6.2v3.5' }, { p: 'M9 12.5v5.5M12 10.5v8.5M15 12v6' }],
  alert: [{ p: 'M12 3.5l9.5 16.5h-19z' }, { p: 'M12 10v4.2M12 17.3v.4' }],
  clock: [{ c: [12, 12, 8.5] }, { p: 'M12 7.5v4.8l3.2 2' }],
  calendar: [{ r: [3.5, 5, 17, 15.5, 2.2] }, { p: 'M8 3.2v3.2M16 3.2v3.2M3.5 9.5h17' }],
  trash: [{ p: 'M4.5 7h15M9.5 7V4.5h5V7M6.5 7l1 12.5a1.5 1.5 0 0 0 1.5 1.4h6a1.5 1.5 0 0 0 1.5-1.4L17.5 7' }],
  landmark: [{ p: 'M3.5 9.5L12 4l8.5 5.5z' }, { p: 'M6 9.5v7.5M10 9.5v7.5M14 9.5v7.5M18 9.5v7.5M3.5 19.5h17' }],
  receipt: [{ p: 'M5.5 3.5h13v17l-2.2-1.6-2.1 1.6-2.2-1.6-2.2 1.6-2.1-1.6-2.2 1.6z' }, { p: 'M9 9h6M9 13h4' }],
  creditCard: [{ r: [3, 5.5, 18, 13, 2.2] }, { p: 'M3 10h18M7 14.8h3.5' }],
  briefcase: [{ r: [3.5, 7.5, 17, 12, 2.2] }, { p: 'M9 7.5V5.5A1.5 1.5 0 0 1 10.5 4h3A1.5 1.5 0 0 1 15 5.5v2M3.5 12.5h17' }],
  heartPulse: [{ p: 'M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7a4.3 4.3 0 0 1 7.5 2.8C19.5 15.4 12 20 12 20z' }, { p: 'M8.5 12h2l1.2-2.2 1.6 4 1.2-1.8h1.5' }],
  car: [{ p: 'M5 14l1.8-5.2A2 2 0 0 1 8.7 7.5h6.6a2 2 0 0 1 1.9 1.3L19 14' }, { r: [3.5, 13.5, 17, 5, 1.8] }, { p: 'M6 18.5v2M18 18.5v2' }],
  folderStar: [{ p: 'M3 7.5A1.5 1.5 0 0 1 4.5 6h4.5l2 2h8.5A1.5 1.5 0 0 1 21 9.5v9a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 18.5z' }, { p: 'M12 11.2l1 2.1 2.3.3-1.7 1.6.4 2.3-2-1.1-2 1.1.4-2.3-1.7-1.6 2.3-.3z' }],
  wrench: [{ p: 'M14.7 6.3a4.5 4.5 0 0 0-5.8 5.8L4 17l3 3 4.9-4.9a4.5 4.5 0 0 0 5.8-5.8l-2.6 2.6-2-2z' }],
  mapPin: [{ p: 'M12 20.5s6-5.4 6-10.2a6 6 0 1 0-12 0c0 4.8 6 10.2 6 10.2z' }, { c: [12, 10.2, 2.2] }],
  userCheck: [{ c: [9.5, 8.2, 3.4] }, { p: 'M3.5 19.5c1.3-3.2 3.4-4.8 6-4.8s4.7 1.6 6 4.8' }, { p: 'M16 11.5l1.8 1.8 3.4-3.5' }],
  fileX: [{ p: 'M6 3.5h8l4.5 4.5v11A1.5 1.5 0 0 1 17 20.5H6A1.5 1.5 0 0 1 4.5 19V5A1.5 1.5 0 0 1 6 3.5z' }, { p: 'M9.5 12l5 5M14.5 12l-5 5' }],
  layers: [{ p: 'M12 4l8.5 4.5L12 13 3.5 8.5z' }, { p: 'M3.5 12.8L12 17.2l8.5-4.4M3.5 16.5L12 20.8l8.5-4.3' }],
  megaphone: [{ p: 'M4 10.5v3.5h3l7.5 4V6.5L7 10.5z' }, { p: 'M7.5 14l1.2 4.8h2.2L9.8 14M17.5 9.5a3.5 3.5 0 0 1 0 5' }],
  cloud: [{ p: 'M7 18.5a4.5 4.5 0 0 1-.6-9 6 6 0 0 1 11.4 1.6A3.8 3.8 0 0 1 17.2 18.5z' }, { p: 'M12 11v5M9.8 13.2L12 11l2.2 2.2' }],
  download: [{ p: 'M12 4v11M7.5 10.5L12 15l4.5-4.5' }, { p: 'M4.5 19.5h15' }],
  signature: [{ p: 'M3.5 17.5c2.2-3.8 4.2-6 5.2-5.4.9.5-.4 4.2.8 4.5 1.1.3 3-2.9 4.1-2.6.9.2.6 2.3 1.9 2.3 1.1 0 2.6-1.4 4.8-3' }, { p: 'M3.5 20.5h17' }],
  sparkle: [{ p: 'M11 3.5l1.9 5.1 5.1 1.9-5.1 1.9L11 17.5l-1.9-5.1L4 10.5l5.1-1.9z' }, { p: 'M18.5 15.5v5M16 18h5' }],
  server: [{ r: [4, 4.5, 16, 6.5, 1.8] }, { r: [4, 13, 16, 6.5, 1.8] }, { p: 'M7.5 7.8h.01M7.5 16.3h.01' }],
  key: [{ c: [8, 15.5, 4] }, { p: 'M11 12.5l8.5-8.5M16.5 7l2.5 2.5M14.3 9.2l2 2' }],
  eye: [{ p: 'M2.5 12s3.5-6.5 9.5-6.5 9.5 6.5 9.5 6.5-3.5 6.5-9.5 6.5S2.5 12 2.5 12z' }, { c: [12, 12, 3] }],
  eyeOff: [{ p: 'M2.5 12s3.5-6.5 9.5-6.5c1.6 0 3 .4 4.2 1M21.5 12s-3.5 6.5-9.5 6.5c-1.6 0-3-.4-4.2-1' }, { p: 'M4 4l16 16' }],
} satisfies Record<string, Shape[]>;

/** Name of an icon. */
export type IconName = keyof typeof ICONS;

/** Icon per folder; custom folders get the star folder. */
const FOLDER_ICONS: Record<string, IconName> = {
  Alle: 'archive', Behörden: 'landmark', Steuern: 'receipt', Versicherung: 'shield', Bank: 'creditCard',
  Arbeit: 'briefcase', Wohnung: 'home', Gesundheit: 'heartPulse', Auto: 'car', Gesendet: 'send',
};

/**
 * Returns the icon of a folder.
 * @param folder Folder name.
 */
export const folderIcon = (folder: string): IconName => FOLDER_ICONS[folder] ?? 'folderStar';

/** Icons that point along the reading direction and flip in right-to-left languages. */
const MIRRORED: IconName[] = ['back', 'chevronRight'];

/**
 * Draws one line icon (decorative, hidden from screen readers).
 * @param props name, size (default 22), color, strokeWidth (default 2).
 */
export const Icon = ({ name, size = 22, color, strokeWidth = 2 }: { name: IconName; size?: number; color: string; strokeWidth?: number }) => {
  const rtl = useDirection() === 'rtl';
  const mirrored = rtl && MIRRORED.includes(name);
  return (
    <Svg testID={`icon-${name}`} style={mirrored ? { transform: [{ scaleX: -1 }] } : undefined} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {(ICONS[name] as Shape[]).map((s, i) => {
        if ('p' in s) return <Path key={i} d={s.p} />;
        if ('c' in s) return <Circle key={i} cx={s.c[0]} cy={s.c[1]} r={s.c[2]} />;
        return <Rect key={i} x={s.r[0]} y={s.r[1]} width={s.r[2]} height={s.r[3]} rx={s.r[4]} />;
      })}
    </Svg>
  );
};

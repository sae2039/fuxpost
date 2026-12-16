/** @file letterLayouts.ts — The twenty letter layouts (DIN 5008 plus nineteen styled ones) as printable HTML (A4 or A3, upright or across) for PDF and print. */
import type { DraftContent, Profile } from './types';
import { escapeHtml, isolated, isolatedLines, renderDin5008Html } from './din5008';
import { htmlAttributes, referenceLabel } from './letterDirection';
import { formatGerman } from './dates';
import { DEFAULT_PAPER, paperMm, paperPoints, type PaperFormat } from './paper';
import { PAGE_MARGIN_MM, scaleUnits, sheetCss, sheetScale, viewportMeta } from './sheetCss';

export { DEFAULT_PAPER, paperMm, paperPoints, type PaperFormat };

/** Look of a printed letter. */
export type LetterLayout = 'din5008' | 'modern' | 'minimal' | 'klassisch' | 'elegant' | 'nordisch' | 'kompakt' | 'dezent' | 'akzentlinie' | 'formal'
  | 'sachlich' | 'business' | 'magazin' | 'rahmen' | 'seitenband' | 'tintenblau' | 'waldgruen' | 'weinrot' | 'schreibmaschine' | 'grossschrift';

/** All layouts in display order; din5008 is the default. */
export const LETTER_LAYOUTS: LetterLayout[] = ['din5008', 'modern', 'minimal', 'klassisch', 'elegant', 'nordisch', 'kompakt', 'dezent', 'akzentlinie', 'formal',
  'sachlich', 'business', 'magazin', 'rahmen', 'seitenband', 'tintenblau', 'waldgruen', 'weinrot', 'schreibmaschine', 'grossschrift'];

/** German names of the layouts (the app shows them through the language files). */
export const LAYOUT_LABEL: Record<LetterLayout, string> = {
  din5008: 'DIN 5008', modern: 'Modern', minimal: 'Schlicht', klassisch: 'Klassisch', elegant: 'Elegant', nordisch: 'Nordisch', kompakt: 'Kompakt', dezent: 'Dezent', akzentlinie: 'Akzentlinie', formal: 'Formell',
  sachlich: 'Sachlich', business: 'Business', magazin: 'Magazin', rahmen: 'Rahmen', seitenband: 'Seitenband', tintenblau: 'Tintenblau', waldgruen: 'Waldgrün', weinrot: 'Weinrot', schreibmaschine: 'Schreibmaschine', grossschrift: 'Große Schrift',
};

/** Accent colour of the modern layout (dark blue; the app's orange is not used on letters). */
export const MODERN_ACCENT = '#1F4E79';

/**
 * Escapes text and turns line breaks into <br>.
 * @param s Raw text.
 */
const lines = (s: string): string => escapeHtml(s).replace(/\n/g, '<br>');

/**
 * Inline SVG of the drawn signature, or ''.
 * @param path SVG path or null.
 */
const signatureSvg = (path: string | null): string =>
  path ? `<svg viewBox="0 0 310 110" width="175" height="62" fill="none" stroke="#1F2A44" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><path d="${escapeHtml(path)}"/></svg>` : '';

/**
 * Date line "Ort, TT.MM.JJJJ".
 * @param p Profile. @param date Letter date.
 */
const placeAndDate = (p: Profile, date: Date): string => {
  const town = p.city.replace(/^\d{4,5}\s*/, '').trim();
  return `${town ? `${isolated(town)}, ` : ''}${formatGerman(date)}`;
};

/** How the sender block at the top looks. */
export type HeaderForm = 'bar' | 'line' | 'plain' | 'side' | 'center' | 'right' | 'frame';

/** Look of one styled layout: font, colours, sizes and the form of the header. */
type LayoutStyle = { header: HeaderForm; font: string; accent: string; ink: string; size: string; margin: string; spacing: string };

const SANS = "'Helvetica Neue', Arial, sans-serif";
const SERIF = "Georgia, 'Times New Roman', serif";
const TYPEWRITER = "'Courier New', Courier, monospace";

/** The styled layouts (everything except DIN 5008); none uses the app's orange. */
const LAYOUT_STYLES: Record<Exclude<LetterLayout, 'din5008'>, LayoutStyle> = {
  modern: { header: 'bar', font: SANS, accent: MODERN_ACCENT, ink: '#1F2A44', size: '11pt', margin: '14mm 20mm 0 25mm', spacing: '1.5' },
  minimal: { header: 'plain', font: SERIF, accent: '#5B6475', ink: '#1F2A44', size: '11.5pt', margin: '22mm 25mm 0 25mm', spacing: '1.6' },
  klassisch: { header: 'center', font: SERIF, accent: '#333333', ink: '#1A1A1A', size: '11.5pt', margin: '20mm 25mm 0 25mm', spacing: '1.55' },
  elegant: { header: 'center', font: SERIF, accent: '#6B4E71', ink: '#2B2233', size: '11pt', margin: '22mm 28mm 0 28mm', spacing: '1.6' },
  nordisch: { header: 'line', font: SANS, accent: '#2F6F6A', ink: '#1E2B2A', size: '10.5pt', margin: '18mm 24mm 0 24mm', spacing: '1.5' },
  kompakt: { header: 'plain', font: SANS, accent: '#374151', ink: '#111827', size: '10pt', margin: '14mm 18mm 0 20mm', spacing: '1.4' },
  dezent: { header: 'line', font: SANS, accent: '#8A93A3', ink: '#2D3340', size: '11pt', margin: '20mm 25mm 0 25mm', spacing: '1.5' },
  akzentlinie: { header: 'side', font: SANS, accent: '#2563EB', ink: '#1B2437', size: '11pt', margin: '18mm 22mm 0 30mm', spacing: '1.5' },
  formal: { header: 'bar', font: SERIF, accent: '#1F2937', ink: '#111827', size: '11pt', margin: '14mm 22mm 0 25mm', spacing: '1.55' },
  sachlich: { header: 'plain', font: SANS, accent: '#475569', ink: '#0F172A', size: '10.5pt', margin: '20mm 25mm 0 25mm', spacing: '1.5' },
  business: { header: 'bar', font: SANS, accent: '#0F3D3E', ink: '#10201F', size: '11pt', margin: '14mm 20mm 0 25mm', spacing: '1.5' },
  magazin: { header: 'right', font: SERIF, accent: '#BE123C', ink: '#2A1B20', size: '11pt', margin: '18mm 24mm 0 24mm', spacing: '1.6' },
  rahmen: { header: 'frame', font: SERIF, accent: '#1E3A8A', ink: '#111827', size: '11pt', margin: '18mm 24mm 0 24mm', spacing: '1.55' },
  seitenband: { header: 'side', font: SERIF, accent: '#047857', ink: '#10231C', size: '11pt', margin: '18mm 22mm 0 30mm', spacing: '1.55' },
  tintenblau: { header: 'right', font: SANS, accent: '#1D4ED8', ink: '#0F1A3A', size: '11pt', margin: '18mm 24mm 0 24mm', spacing: '1.5' },
  waldgruen: { header: 'line', font: SERIF, accent: '#166534', ink: '#0F2316', size: '11pt', margin: '20mm 25mm 0 25mm', spacing: '1.55' },
  weinrot: { header: 'center', font: SERIF, accent: '#7F1D1D', ink: '#2B1212', size: '11pt', margin: '20mm 26mm 0 26mm', spacing: '1.6' },
  schreibmaschine: { header: 'plain', font: TYPEWRITER, accent: '#374151', ink: '#111827', size: '10pt', margin: '20mm 25mm 0 25mm', spacing: '1.5' },
  grossschrift: { header: 'bar', font: SANS, accent: '#111827', ink: '#111827', size: '13pt', margin: '14mm 20mm 0 25mm', spacing: '1.55' },
};

/** Type face of a layout in the app preview. */
export type LookFamily = 'sans' | 'serif' | 'mono';
/** How a layout looks in the app (preview and picker). `scale` is the text size relative to the usual 11 pt. */
type LayoutLook = { header: HeaderForm; accent: string; family: LookFamily; scale: number };

const familyOf = (font: string): LookFamily => (font === SERIF ? 'serif' : font === TYPEWRITER ? 'mono' : 'sans');

/** How a layout looks in the app (preview and picker): header form, accent colour, type face and relative text size. */
export const LAYOUT_LOOK: Record<LetterLayout, LayoutLook> = {
  din5008: { header: 'plain', accent: '#5B6475', family: 'sans', scale: 1 },
  ...(Object.fromEntries(Object.entries(LAYOUT_STYLES).map(([id, st]) => [id, { header: st.header, accent: st.accent, family: familyOf(st.font), scale: parseFloat(st.size) / 11 }])) as Record<Exclude<LetterLayout, 'din5008'>, LayoutLook>),
};

/**
 * Header block of a styled layout.
 * @param style Layout style. @param p Profile.
 */
const header = (style: LayoutStyle, p: Profile): string => {
  const contact = [p.street, p.city, p.phone, p.email].filter(Boolean).map(isolated).join(' · ');
  const name = isolated(p.name);
  if (style.header === 'bar') return `<div class="bar"><div class="name">${name}</div><div class="contact">${contact}</div></div>`;
  if (style.header === 'plain') return `<div class="from">${isolatedLines([p.name, p.street, p.city].filter(Boolean).join('\n'))}</div>`;
  return `<div class="head"><div class="name">${name}</div><div class="contact">${contact}</div></div>`;
};

/** Extra CSS of the sender block (class head) per header form. */
const HEAD_CSS: Record<HeaderForm, (accent: string) => string> = {
  bar: () => '',
  plain: () => '',
  side: () => '',
  line: (a) => `border-bottom: 0.6pt solid ${a}; padding-bottom: 4mm;`,
  center: (a) => `text-align: center; border-bottom: 0.6pt solid ${a}; padding-bottom: 4mm;`,
  right: (a) => `text-align: start; border-bottom: 0.6pt solid ${a}; padding-bottom: 4mm;`,
  frame: (a) => `text-align: center; border: 0.8pt solid ${a}; padding: 4mm;`,
};

/**
 * CSS of a styled layout.
 * @param s Layout style.
 */
const styleSheet = (s: LayoutStyle, paper: PaperFormat): string => {
  const k = sheetScale(paper);
  const u = (css: string): string => scaleUnits(css, k);
  const sheet = paperMm(paper);
  const side = s.header === 'side';
  return `
${sheetCss(paper)}
body { margin: 0; font-family: ${s.font}; color: ${s.ink}; background: #FFFFFF; font-size: ${u(s.size)}; position: relative; ${side ? `min-height: ${sheet.height - 2 * PAGE_MARGIN_MM}mm;` : ''} }
${side ? `body::before { content: ''; position: absolute; top: 0; bottom: 0; inset-inline-start: ${u('12mm')}; border-inline-start: 3pt solid ${s.accent}; }` : ''}
.bar { background: ${s.accent}; color: #FFFFFF; padding: ${u('12mm 20mm 8mm 25mm')}; }
.bar .name { font-size: ${u('20pt')}; font-weight: bold; }
.bar .contact { font-size: ${u('9pt')}; margin-top: 2mm; }
.page { padding: ${u(s.header === 'bar' ? '14mm 20mm 0 25mm' : s.margin)}; }
.head { ${HEAD_CSS[s.header](s.accent)} margin-bottom: 8mm; }
.head .name { ${s.header === 'center' ? `font-size: ${u('17pt')}; letter-spacing: 0.6pt;` : `font-size: ${u('15pt')};`} font-weight: bold; }
.head .contact { font-size: ${u('8.5pt')}; color: ${s.accent}; margin-top: 1.5mm; }
.from { font-size: ${u('9pt')}; color: #5B6475; line-height: 1.4; }
.to { margin-top: 10mm; min-height: 28mm; line-height: 1.4; }
.meta { text-align: start; font-size: ${u('9pt')}; color: #5B6475; margin: 6mm 0 8mm; }
.subject { font-weight: bold; font-size: 1.15em; border-inline-start: 3pt solid ${s.accent}; padding-inline-start: 3mm; margin-bottom: 8mm; }
.body { line-height: ${s.spacing}; }
`;
};

/**
 * Renders one styled layout.
 * @param style Layout style. @param d Draft. @param p Profile. @param sig Signature path. @param date Date. @param reference Their reference.
 */
const renderStyled = (style: LayoutStyle, d: DraftContent, p: Profile, sig: string | null, date: Date, reference: string | null, paper: PaperFormat): string => `<!DOCTYPE html><html ${htmlAttributes(d)}><head><meta charset="utf-8">${viewportMeta(paper)}<style>${styleSheet(style, paper)}</style></head><body>
${style.header === 'bar' ? header(style, p) : ''}<div class="page">${style.header === 'bar' ? '' : header(style, p)}
<div class="to">${isolatedLines(d.to)}</div>
<div class="meta">${reference ? `${escapeHtml(referenceLabel(d))}: ${isolated(reference)} · ` : ''}${placeAndDate(p, date)}</div>
<div class="subject">${escapeHtml(d.subject)}</div><div class="body">${lines(d.body)}</div>${signatureSvg(sig)}</div>
</body></html>`;

/**
 * Renders a letter in the chosen layout as a printable A4 HTML page (always white paper).
 * @param layout Layout. @param d Recipient, subject and body. @param p Sender profile. @param signaturePath Signature or null.
 * @param date Letter date. @param reference "Ihr Zeichen" or null. @param paper Sheet format (A4 upright by default).
 */
export const renderLetterHtml = (layout: LetterLayout, d: DraftContent, p: Profile, signaturePath: string | null, date: Date, reference: string | null, paper: PaperFormat = DEFAULT_PAPER): string => {
  if (layout === 'din5008') return renderDin5008Html(d, p, signaturePath, date, reference, paper);
  return renderStyled(LAYOUT_STYLES[layout], d, p, signaturePath, date, reference, paper);
};

/** @file letterLayouts.ts — The ten letter layouts (DIN 5008 plus nine styled ones) as printable A4 HTML for PDF and print. */
import type { DraftContent, Profile } from './types';
import { escapeHtml, renderDin5008Html } from './din5008';
import { formatGerman } from './dates';

/** Look of a printed letter. */
export type LetterLayout = 'din5008' | 'modern' | 'minimal' | 'klassisch' | 'elegant' | 'nordisch' | 'kompakt' | 'dezent' | 'akzentlinie' | 'formal';

/** All layouts in display order; din5008 is the default. */
export const LETTER_LAYOUTS: LetterLayout[] = ['din5008', 'modern', 'minimal', 'klassisch', 'elegant', 'nordisch', 'kompakt', 'dezent', 'akzentlinie', 'formal'];

/** German names of the layouts (the app shows them through the language files). */
export const LAYOUT_LABEL: Record<LetterLayout, string> = {
  din5008: 'DIN 5008', modern: 'Modern', minimal: 'Schlicht', klassisch: 'Klassisch', elegant: 'Elegant', nordisch: 'Nordisch', kompakt: 'Kompakt', dezent: 'Dezent', akzentlinie: 'Akzentlinie', formal: 'Formell',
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
  return `${town ? `${escapeHtml(town)}, ` : ''}${formatGerman(date)}`;
};

/** How the sender block at the top looks. */
export type HeaderForm = 'bar' | 'line' | 'plain' | 'side' | 'center';

/** Look of one styled layout: font, colours, sizes and the form of the header. */
type LayoutStyle = { header: HeaderForm; font: string; accent: string; ink: string; size: string; margin: string; spacing: string };

const SANS = "'Helvetica Neue', Arial, sans-serif";
const SERIF = "Georgia, 'Times New Roman', serif";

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
};

/** How a layout looks in the app (preview and picker): header form, accent colour and whether the text is set in a serif font. */
export const LAYOUT_LOOK: Record<LetterLayout, { header: HeaderForm; accent: string; serif: boolean }> = {
  din5008: { header: 'plain', accent: '#5B6475', serif: false },
  ...(Object.fromEntries(Object.entries(LAYOUT_STYLES).map(([id, st]) => [id, { header: st.header, accent: st.accent, serif: st.font === SERIF }])) as Record<Exclude<LetterLayout, 'din5008'>, { header: HeaderForm; accent: string; serif: boolean }>),
};

/**
 * Header block of a styled layout.
 * @param style Layout style. @param p Profile.
 */
const header = (style: LayoutStyle, p: Profile): string => {
  const contact = escapeHtml([p.street, p.city, p.phone, p.email].filter(Boolean).join(' · '));
  const name = escapeHtml(p.name);
  if (style.header === 'bar') return `<div class="bar"><div class="name">${name}</div><div class="contact">${contact}</div></div>`;
  if (style.header === 'plain') return `<div class="from">${lines([p.name, p.street, p.city].filter(Boolean).join('\n'))}</div>`;
  return `<div class="head"><div class="name">${name}</div><div class="contact">${contact}</div></div>`;
};

/**
 * CSS of a styled layout.
 * @param s Layout style.
 */
const styleSheet = (s: LayoutStyle): string => `
@page { size: A4; margin: 0; }
body { margin: 0; font-family: ${s.font}; color: ${s.ink}; background: #FFFFFF; font-size: ${s.size}; }
.bar { background: ${s.accent}; color: #FFFFFF; padding: 12mm 20mm 8mm 25mm; }
.bar .name { font-size: 20pt; font-weight: bold; }
.bar .contact { font-size: 9pt; margin-top: 2mm; }
.page { padding: ${s.header === 'bar' ? '14mm 20mm 0 25mm' : s.margin}; ${s.header === 'side' ? `border-left: 3pt solid ${s.accent}; margin-left: 12mm; min-height: 250mm;` : ''} }
.head { ${s.header === 'center' ? 'text-align: center;' : ''} ${s.header === 'line' || s.header === 'center' ? `border-bottom: 0.6pt solid ${s.accent}; padding-bottom: 4mm;` : ''} margin-bottom: 8mm; }
.head .name { font-size: ${s.header === 'center' ? '17pt' : '15pt'}; font-weight: bold; ${s.header === 'center' ? 'letter-spacing: 0.6pt;' : ''} }
.head .contact { font-size: 8.5pt; color: ${s.accent}; margin-top: 1.5mm; }
.from { font-size: 9pt; color: #5B6475; line-height: 1.4; }
.to { margin-top: 10mm; min-height: 28mm; line-height: 1.4; }
.meta { text-align: right; font-size: 9pt; color: #5B6475; margin: 6mm 0 8mm; }
.subject { font-weight: bold; font-size: 1.15em; border-left: 3pt solid ${s.accent}; padding-left: 3mm; margin-bottom: 8mm; }
.body { line-height: ${s.spacing}; }
`;

/**
 * Renders one styled layout.
 * @param style Layout style. @param d Draft. @param p Profile. @param sig Signature path. @param date Date. @param reference Their reference.
 */
const renderStyled = (style: LayoutStyle, d: DraftContent, p: Profile, sig: string | null, date: Date, reference: string | null): string => `<!DOCTYPE html><html lang="de"><head><meta charset="utf-8"><style>${styleSheet(style)}</style></head><body>
${style.header === 'bar' ? header(style, p) : ''}<div class="page">${style.header === 'bar' ? '' : header(style, p)}
<div class="to">${lines(d.to)}</div>
<div class="meta">${reference ? `Ihr Zeichen: ${escapeHtml(reference)} · ` : ''}${placeAndDate(p, date)}</div>
<div class="subject">${escapeHtml(d.subject)}</div><div class="body">${lines(d.body)}</div>${signatureSvg(sig)}</div>
</body></html>`;

/**
 * Renders a letter in the chosen layout as a printable A4 HTML page (always white paper).
 * @param layout Layout. @param d Recipient, subject and body. @param p Sender profile. @param signaturePath Signature or null.
 * @param date Letter date. @param reference "Ihr Zeichen" or null.
 */
export const renderLetterHtml = (layout: LetterLayout, d: DraftContent, p: Profile, signaturePath: string | null, date: Date, reference: string | null): string => {
  if (layout === 'din5008') return renderDin5008Html(d, p, signaturePath, date, reference);
  return renderStyled(LAYOUT_STYLES[layout], d, p, signaturePath, date, reference);
};

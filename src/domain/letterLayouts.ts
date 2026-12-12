/** @file letterLayouts.ts — The three letter layouts (DIN 5008, Modern, Schlicht) as printable A4 HTML for PDF and print. */
import type { DraftContent, Profile } from './types';
import { escapeHtml, renderDin5008Html } from './din5008';
import { formatGerman } from './dates';

/** Look of a printed letter. */
export type LetterLayout = 'din5008' | 'modern' | 'minimal';

/** All layouts in display order; din5008 is the default. */
export const LETTER_LAYOUTS: LetterLayout[] = ['din5008', 'modern', 'minimal'];

/** Accent colour of the modern layout (the app's orange). */
export const MODERN_ACCENT = '#F26B1D';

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

/**
 * Modern layout: orange header bar with the sender's name, contact line, recipient, date right.
 * @param d Draft. @param p Profile. @param sig Signature path. @param date Date. @param reference Their reference.
 */
const renderModern = (d: DraftContent, p: Profile, sig: string | null, date: Date, reference: string | null): string => `<!DOCTYPE html><html lang="de"><head><meta charset="utf-8"><style>
@page { size: A4; margin: 0; }
body { margin: 0; font-family: 'Helvetica Neue', Arial, sans-serif; color: #1F2A44; background: #FFFFFF; font-size: 11pt; }
.bar { background: ${MODERN_ACCENT}; color: #FFFFFF; padding: 12mm 20mm 8mm 25mm; }
.name { font-size: 20pt; font-weight: bold; }
.contact { font-size: 9pt; margin-top: 2mm; }
.page { padding: 14mm 20mm 0 25mm; }
.to { min-height: 30mm; line-height: 1.4; }
.meta { text-align: right; font-size: 9pt; color: #5B6475; margin: 6mm 0 8mm; }
.subject { font-weight: bold; font-size: 13pt; border-left: 3pt solid ${MODERN_ACCENT}; padding-left: 3mm; margin-bottom: 8mm; }
.body { line-height: 1.5; }
</style></head><body>
<div class="bar"><div class="name">${escapeHtml(p.name)}</div><div class="contact">${escapeHtml([p.street, p.city, p.phone, p.email].filter(Boolean).join(' · '))}</div></div>
<div class="page"><div class="to">${lines(d.to)}</div>
<div class="meta">${reference ? `Ihr Zeichen: ${escapeHtml(reference)} · ` : ''}${placeAndDate(p, date)}</div>
<div class="subject">${escapeHtml(d.subject)}</div><div class="body">${lines(d.body)}</div>${signatureSvg(sig)}</div>
</body></html>`;

/**
 * Minimal layout: small sender top left, lots of white space, no return line or info block.
 * @param d Draft. @param p Profile. @param sig Signature path. @param date Date. @param reference Their reference.
 */
const renderMinimal = (d: DraftContent, p: Profile, sig: string | null, date: Date, reference: string | null): string => `<!DOCTYPE html><html lang="de"><head><meta charset="utf-8"><style>
@page { size: A4; margin: 0; }
body { margin: 0; font-family: Georgia, 'Times New Roman', serif; color: #1F2A44; background: #FFFFFF; font-size: 11.5pt; }
.page { padding: 22mm 25mm 0 25mm; }
.from { font-size: 9pt; color: #5B6475; line-height: 1.4; }
.to { margin-top: 18mm; min-height: 28mm; line-height: 1.4; }
.date { margin: 10mm 0 10mm; color: #5B6475; }
.subject { font-weight: bold; margin-bottom: 8mm; }
.body { line-height: 1.6; }
</style></head><body><div class="page">
<div class="from">${lines([p.name, p.street, p.city].filter(Boolean).join('\n'))}</div>
<div class="to">${lines(d.to)}</div>
<div class="date">${reference ? `Ihr Zeichen: ${escapeHtml(reference)}<br>` : ''}${placeAndDate(p, date)}</div>
<div class="subject">${escapeHtml(d.subject)}</div><div class="body">${lines(d.body)}</div>${signatureSvg(sig)}
</div></body></html>`;

/**
 * Renders a letter in the chosen layout as a printable A4 HTML page (always white paper).
 * @param layout Layout. @param d Recipient, subject and body. @param p Sender profile. @param signaturePath Signature or null.
 * @param date Letter date. @param reference "Ihr Zeichen" or null.
 */
export const renderLetterHtml = (layout: LetterLayout, d: DraftContent, p: Profile, signaturePath: string | null, date: Date, reference: string | null): string => {
  if (layout === 'modern') return renderModern(d, p, signaturePath, date, reference);
  if (layout === 'minimal') return renderMinimal(d, p, signaturePath, date, reference);
  return renderDin5008Html(d, p, signaturePath, date, reference);
};

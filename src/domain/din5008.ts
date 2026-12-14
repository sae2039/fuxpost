/** @file din5008.ts — HTML of a DIN 5008 business letter (window envelope layout), used for preview, PDF and print (spec W7). */
import type { DraftContent, Profile } from './types';
import { formatGerman } from './dates';
import { DEFAULT_PAPER, pageSizeCss, paperMm, type PaperFormat } from './paper';

/**
 * Escapes text for safe use inside HTML.
 * @param s Raw text.
 */
export const escapeHtml = (s: string): string =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/**
 * Turns line breaks into <br> after escaping.
 * @param s Raw multi-line text.
 */
const lines = (s: string): string => escapeHtml(s).replace(/\n/g, '<br>');

/**
 * Extracts the town from "PLZ Ort" ("40822 Mettmann" → "Mettmann").
 * @param city Postcode and town.
 */
const townOf = (city: string): string => city.replace(/^\d{4,5}\s*/, '').trim() || city;

/**
 * Renders the complete DIN 5008 letter as a printable A4 HTML page (always white paper).
 * @param d Recipient, subject and body. @param p Sender profile. @param signaturePath SVG path of the drawn signature or null.
 * @param date Letter date. @param reference "Ihr Zeichen" of the answered letter or null. @param paper Sheet format (A4 upright by default).
 */
export const renderDin5008Html = (d: DraftContent, p: Profile, signaturePath: string | null, date: Date, reference: string | null, paper: PaperFormat = DEFAULT_PAPER): string => {
  const sheet = paperMm(paper);
  const returnLine = [p.name, p.street, p.city].filter(Boolean).join(' · ');
  const signature = signaturePath
    ? `<svg viewBox="0 0 310 110" width="175" height="62" fill="none" stroke="#1F2A44" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><path d="${escapeHtml(signaturePath)}"/></svg>`
    : '';
  return `<!DOCTYPE html><html lang="de"><head><meta charset="utf-8"><style>
@page { size: ${pageSizeCss(paper)}; margin: 0; }
body { margin: 0; font-family: Arial, Helvetica, sans-serif; color: #1F2A44; background: #FFFFFF; font-size: 11pt; }
.page { position: relative; width: ${sheet.width}mm; min-height: ${sheet.height}mm; padding: 0 20mm 0 25mm; box-sizing: border-box; }
.return { position: absolute; top: 45mm; left: 25mm; width: 85mm; font-size: 7pt; text-decoration: underline; }
.address { position: absolute; top: 50mm; left: 25mm; width: 85mm; height: 40mm; }
.info { position: absolute; top: 50mm; right: 10mm; width: 75mm; font-size: 9pt; line-height: 1.5; }
.content { padding-top: 103.46mm; }
.subject { font-weight: bold; margin-bottom: 8mm; }
.body { line-height: 1.45; }
</style></head><body><div class="page">
<div class="return">${escapeHtml(returnLine)}</div>
<div class="address">${lines(d.to)}</div>
<div class="info">${lines([p.name, p.street, p.city, p.phone, p.email].filter(Boolean).join('\n'))}<br><br>${reference ? `Ihr Zeichen: ${escapeHtml(reference)}<br>` : ''}${escapeHtml(townOf(p.city))}, ${formatGerman(date)}</div>
<div class="content"><div class="subject">${escapeHtml(d.subject)}</div><div class="body">${lines(d.body)}</div>${signature}</div>
</div></body></html>`;
};

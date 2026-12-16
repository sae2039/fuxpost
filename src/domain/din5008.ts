/** @file din5008.ts — HTML of a DIN 5008 business letter (window envelope layout), used for preview, PDF and print (spec W7). */
import type { DraftContent, Profile } from './types';
import { formatGerman } from './dates';
import { htmlAttributes, referenceLabel } from './letterDirection';
import { DEFAULT_PAPER, paperMm, type PaperFormat } from './paper';
import { PAGE_MARGIN_MM, isNarrowSheet, scaleUnits, sheetCss, sheetScale, viewportMeta } from './sheetCss';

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
 * Escapes text and wraps every line in its own bidi isolate, so Latin names, numbers and e-mail addresses keep their character order inside right-to-left text.
 * @param s Raw multi-line text.
 */
export const isolatedLines = (s: string): string => s.split('\n').map((l) => `<bdi>${escapeHtml(l)}</bdi>`).join('<br>');

/**
 * Escapes one text part and wraps it in a bidi isolate.
 * @param s Raw text.
 */
export const isolated = (s: string): string => `<bdi>${escapeHtml(s)}</bdi>`;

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
  const returnLine = [p.name, p.street, p.city].filter(Boolean);
  const signature = signaturePath
    ? `<svg viewBox="0 0 310 110" width="175" height="62" fill="none" stroke="#1F2A44" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><path d="${escapeHtml(signaturePath)}"/></svg>`
    : '';
  const k = sheetScale(paper);
  const narrow = isNarrowSheet(paper);
  const [pad, left, blockWidth, infoWidth, infoRight, top, contentTop] = narrow
    ? ['0 12mm 0 15mm', '15mm', '65mm', '50mm', '8mm', 0.8, 84]
    : ['0 20mm 0 25mm', '25mm', '85mm', '75mm', '10mm', 1, 103.46];
  return `<!DOCTYPE html><html ${htmlAttributes(d)}><head><meta charset="utf-8">${viewportMeta(paper)}<style>
${sheetCss(paper)}
body { margin: 0; font-family: Arial, Helvetica, sans-serif; color: #1F2A44; background: #FFFFFF; font-size: ${scaleUnits('11pt', k)}; }
.page { position: relative; width: ${sheet.width}mm; min-height: ${sheet.height - 2 * PAGE_MARGIN_MM}mm; padding: ${pad}; box-sizing: border-box; }
.return { position: absolute; top: ${45 * top - PAGE_MARGIN_MM}mm; left: ${left}; width: ${blockWidth}; font-size: 7pt; text-decoration: underline; text-align: start; }
.address { position: absolute; top: ${50 * top - PAGE_MARGIN_MM}mm; left: ${left}; width: ${blockWidth}; height: ${40 * top}mm; text-align: start; }
.info { position: absolute; top: ${50 * top - PAGE_MARGIN_MM}mm; right: ${infoRight}; width: ${infoWidth}; font-size: ${narrow ? 8 : 9}pt; line-height: 1.5; text-align: start; }
.content { padding-top: ${contentTop - PAGE_MARGIN_MM}mm; }
.subject { font-weight: bold; margin-bottom: 8mm; }
.body { line-height: 1.45; }
</style></head><body><div class="page">
<div class="return">${returnLine.map(isolated).join(' · ')}</div>
<div class="address">${isolatedLines(d.to)}</div>
<div class="info">${isolatedLines([p.name, p.street, p.city, p.phone, p.email].filter(Boolean).join('\n'))}<br><br>${reference ? `${escapeHtml(referenceLabel(d))}: ${isolated(reference)}<br>` : ''}${isolated(townOf(p.city))}, ${formatGerman(date)}</div>
<div class="content"><div class="subject">${escapeHtml(d.subject)}</div><div class="body">${lines(d.body)}</div>${signature}</div>
</div></body></html>`;
};

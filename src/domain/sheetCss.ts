/** @file sheetCss.ts — Shared sheet rules of the printable letter HTML: page size, viewport, full-width body and the smaller type and margins of A5. */
import { pageSizeCss, paperMm, type PaperFormat } from './paper';

/** Margin at the top and bottom of every printed page in millimetres. */
export const PAGE_MARGIN_MM = 12;

/** CSS pixels per millimetre (96 dpi), the unit the print WebView lays out in. */
const PX_PER_MM = 96 / 25.4;

/**
 * Factor for type size and margins: A5 is set 10 % smaller than A4 so the letter keeps its proportions.
 * @param paper Paper format.
 */
export const sheetScale = (paper: PaperFormat): number => (paper.size === 'a5' ? 0.9 : 1);

/**
 * True when the sheet is narrower than 180 mm (A5 upright), where the DIN 5008 address and info blocks must be placed closer together.
 * @param paper Paper format.
 */
export const isNarrowSheet = (paper: PaperFormat): boolean => paperMm(paper).width < 180;

/**
 * Multiplies every number with a unit (mm or pt) in a CSS text by a factor.
 * @param css CSS text such as "14mm 20mm 0 25mm" or "11pt". @param factor Factor.
 */
export const scaleUnits = (css: string, factor: number): string =>
  factor === 1 ? css : css.replace(/([\d.]+)(mm|pt)/g, (_, n: string, unit: string) => `${Math.round(parseFloat(n) * factor * 10) / 10}${unit}`);

/**
 * Viewport meta tag whose width is the sheet in CSS pixels, so the print view neither shrinks nor stretches the letter.
 * @param paper Paper format.
 */
export const viewportMeta = (paper: PaperFormat): string => `<meta name="viewport" content="width=${Math.round(paperMm(paper).width * PX_PER_MM)}">`;

/**
 * CSS that makes the page exactly one sheet: page size with a top and bottom margin on every page, body as wide as the sheet, border-box sizing.
 * @param paper Paper format.
 */
export const sheetCss = (paper: PaperFormat): string => `@page { size: ${pageSizeCss(paper)}; margin: ${PAGE_MARGIN_MM}mm 0 ${PAGE_MARGIN_MM}mm 0; }
html, body { width: ${paperMm(paper).width}mm; }
*, *::before, *::after { box-sizing: border-box; }`;

/** @file paper.ts — Paper format of a printed letter: size (A4, A5, A3) and orientation, with sheet measures in millimetres. */

/** Letter paper: A4, A5 or A3, upright or across. */
export type PaperFormat = { size: 'a4' | 'a5' | 'a3'; orientation: 'portrait' | 'landscape' };

/** A4 upright, the format of every letter before the choice existed. */
export const DEFAULT_PAPER: PaperFormat = { size: 'a4', orientation: 'portrait' };

/** Short and long side of each paper size in millimetres. */
const SHEET_MM: Record<PaperFormat['size'], [number, number]> = { a3: [297, 420], a4: [210, 297], a5: [148, 210] };

/**
 * Width and height of the sheet in millimetres.
 * @param paper Paper format.
 */
export const paperMm = (paper: PaperFormat): { width: number; height: number } => {
  const [short, long] = SHEET_MM[paper.size];
  return paper.orientation === 'portrait' ? { width: short, height: long } : { width: long, height: short };
};

/**
 * Width and height in points (1/72 inch) as the system print and PDF functions want them; the sheet is not US Letter by default.
 * @param paper Paper format.
 */
export const paperPoints = (paper: PaperFormat): { width: number; height: number } => {
  const { width, height } = paperMm(paper);
  return { width: Math.round((width * 72) / 25.4), height: Math.round((height * 72) / 25.4) };
};

/**
 * CSS value for @page size ("A4 portrait").
 * @param paper Paper format.
 */
export const pageSizeCss = (paper: PaperFormat): string => `${paper.size.toUpperCase()} ${paper.orientation}`;

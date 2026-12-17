/** @file originalExport.ts — The scanned original as one PDF (page images only, no OCR text) to print, share or save in a folder (K1, K2, K3, A1). */
import type { ServiceDeps } from './deps';
import { requireLetter } from './deps';
import { UserError } from '../domain/userError';
import { DEFAULT_PAPER, pageSizeCss, paperMm } from '../domain/paper';

/**
 * Base64 text of bytes.
 * @param bytes Raw bytes.
 */
const toBase64 = (bytes: Uint8Array): string => {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(binary);
};

/**
 * HTML with one sheet per scanned page in letter order. A letter without pages or a page that cannot be read gives an error, never a PDF with fewer pages.
 * @param deps Services. @param letterId Letter.
 */
const buildOriginalHtml = async (deps: ServiceDeps, letterId: string): Promise<string> => {
  const pages = await deps.repo.listPages(letterId);
  if (pages.length === 0) throw new UserError('error.noPages');
  const images: string[] = [];
  for (const p of pages) {
    const bytes = await deps.files.read(p.imagePath).catch(() => null);
    if (!bytes || bytes.length === 0) throw new UserError('error.pageUnreadable');
    images.push(`<div class="sheet"><img src="data:image/jpeg;base64,${toBase64(bytes)}"/></div>`);
  }
  const { width, height } = paperMm(DEFAULT_PAPER);
  const css = `@page { size: ${pageSizeCss(DEFAULT_PAPER)}; margin: 0; }
body { margin: 0; }
.sheet { width: ${width}mm; height: ${height}mm; display: flex; align-items: center; justify-content: center; overflow: hidden; }
.sheet:not(:last-child) { page-break-after: always; break-after: page; }
img { max-width: 100%; max-height: 100%; object-fit: contain; }`;
  return `<html><head><style>${css}</style></head><body>${images.join('')}</body></html>`;
};

/**
 * Builds a temporary PDF with one scanned page per sheet; the caller deletes it.
 * @param deps Services. @param letterId Letter.
 */
export const buildOriginalPdf = async (deps: ServiceDeps, letterId: string): Promise<string> =>
  deps.output.htmlToPdf(await buildOriginalHtml(deps, letterId), DEFAULT_PAPER);

/**
 * Opens the print dialog with all scanned pages (no OCR text).
 * @param deps Services. @param letterId Letter.
 */
export const printOriginal = async (deps: ServiceDeps, letterId: string): Promise<void> =>
  deps.output.printHtml(await buildOriginalHtml(deps, letterId), DEFAULT_PAPER);

/**
 * Opens the share sheet with the original; the temporary PDF is deleted afterwards, also on failure.
 * @param deps Services. @param letterId Letter.
 */
export const shareOriginal = async (deps: ServiceDeps, letterId: string): Promise<void> => {
  const pdf = await buildOriginalPdf(deps, letterId);
  try {
    await deps.output.share(pdf);
  } finally {
    await deps.files.delete(pdf);
  }
};

/**
 * File name of the saved original.
 * @param title Letter title.
 */
const originalFileName = (title: string): string => `Original-${title.replace(/[\\/:*?"<>|]/g, '_').trim() || 'Brief'}.pdf`;

/**
 * Saves the original as PDF in the chosen folder and returns the file name; the temporary PDF is deleted afterwards.
 * @param deps Services. @param letterId Letter. @param dirUri Folder the user picked.
 */
export const saveOriginal = async (deps: ServiceDeps, letterId: string, dirUri: string): Promise<string> => {
  const letter = await requireLetter(deps, letterId);
  const pdf = await buildOriginalPdf(deps, letterId);
  const name = originalFileName(letter.title);
  try {
    await deps.output.savePdf(dirUri, name, pdf);
  } finally {
    await deps.files.delete(pdf);
  }
  return name;
};

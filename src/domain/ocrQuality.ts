/** @file ocrQuality.ts — Estimates OCR reliability from the recognised text, because ML Kit gives no page confidence. */

const MIN_LENGTH = 40;

/**
 * Estimates a confidence 0..1 from text length and the share of normal characters.
 * @param text Recognised text of one page.
 */
export const estimateOcrConfidence = (text: string): number => {
  const trimmed = text.trim();
  if (trimmed.length < MIN_LENGTH) return 0.2;
  const normal = (trimmed.match(/[A-Za-zÄÖÜäöüß0-9\s.,:;€%()\-/]/g) ?? []).length;
  const ratio = normal / trimmed.length;
  return Math.round(Math.min(1, ratio) * 100) / 100;
};

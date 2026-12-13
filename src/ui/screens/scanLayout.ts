/** @file scanLayout.ts — Size of the camera viewfinder: the largest A4 portrait rectangle inside the free area. */

/** Width divided by height of A4 portrait. */
export const A4_RATIO = 210 / 297;

/**
 * Largest A4 portrait rectangle that fits the area.
 * @param width Free width. @param height Free height.
 * @returns Size; zero when the area is empty.
 */
export const fitA4 = (width: number, height: number): { width: number; height: number } => {
  if (width <= 0 || height <= 0) return { width: 0, height: 0 };
  const w = Math.min(width, height * A4_RATIO);
  return { width: w, height: w / A4_RATIO };
};

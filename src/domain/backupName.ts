/** @file backupName.ts — File name of an exported backup: app name, local date and time; numbered when the target folder already holds that name. */

/**
 * Two-digit number.
 * @param n Value below 100.
 */
const two = (n: number): string => String(n).padStart(2, '0');

/**
 * Free file name for an export.
 * @param now Time of the export (local time). @param taken File names already in the target folder.
 */
export const exportFileName = (now: Date, taken: string[]): string => {
  const base = `FuxPost-Sicherung-${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}-${two(now.getHours())}${two(now.getMinutes())}`;
  const used = new Set(taken);
  if (!used.has(`${base}.fxb`)) return `${base}.fxb`;
  let n = 2;
  while (used.has(`${base} (${n}).fxb`)) n += 1;
  return `${base} (${n}).fxb`;
};

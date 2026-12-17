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

/**
 * Readable name of a folder from its address (the last part, e.g. "Download" for a Download folder on Android).
 * @param uri Folder address from the picker.
 */
export const folderLabel = (uri: string): string => {
  let decoded = uri;
  try { decoded = decodeURIComponent(uri); } catch { /* keep the raw address */ }
  const parts = decoded.split(/[/:]/).filter(Boolean);
  return parts[parts.length - 1] ?? uri;
};

/**
 * True when the file name is that of a Fuxpost backup file (.fxb, any case).
 * @param name File name from the picker.
 */
export const isBackupFileName = (name: string): boolean => /\.fxb$/i.test(name.trim());

/** Page file of a backup with a real page id (a UUID): page-<uuid>.fxb or page-<uuid>.<4 hex>.fxb. */
const UUID_PAGE_FILE = /^page-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}(\.[0-9a-f]{4})?\.fxb$/;

/**
 * True when the name can only come from this app: the snapshot or a page file with a UUID. Used where no record of the own files exists (public folder, deleting a backup on a new phone); a file with another name is never touched.
 * @param name File name.
 */
export const isOwnBackupFile = (name: string): boolean => name === 'snapshot.fxb' || UUID_PAGE_FILE.test(name);

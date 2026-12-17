/** @file composeMirror.ts — Joins the private and the public mirror folder into one MirrorPort; the public folder is a bonus and may fail without stopping the backup. */
import type { MirrorPort } from './ports';
import { UserError } from '../domain/userError';

/**
 * Swallows the failure of the optional public folder.
 * @param action What to do with it. @param fallback Result when it fails.
 */
const optional = async <T>(action: () => Promise<T>, fallback: T): Promise<T> => {
  try { return await action(); } catch { return fallback; }
};

/**
 * Mirror that writes and deletes in both folders, reads from the private one first and then from the public one.
 * @param primary Private app folder (errors are real errors). @param secondary Public folder (errors are ignored).
 */
export const composeMirror = (primary: MirrorPort, secondary: MirrorPort): MirrorPort => ({
  /** Writes the file to both folders. */
  async write(name, data) {
    await primary.write(name, data);
    await optional(() => secondary.write(name, data), undefined);
  },
  /** Reads the newer copy when both folders have the file and can tell their age (an old system backup must not win over a newer public copy); otherwise the private one first. */
  async read(name) {
    const own = await primary.read(name);
    const other = await optional(() => secondary.read(name), null);
    if (!own || !other) return own ?? other;
    const [ownTime, otherTime] = await Promise.all([primary.modifiedAt?.(name) ?? null, optional(async () => secondary.modifiedAt?.(name) ?? null, null)]);
    return ownTime !== null && otherTime !== null && otherTime > ownTime ? other : own;
  },
  /** Names of the files in either folder. */
  async list() {
    return [...new Set([...(await primary.list()), ...(await optional(() => secondary.list(), [] as string[]))])];
  },
  /** Deletes the file in both folders. */
  async remove(name) {
    await primary.remove(name);
    await optional(() => secondary.remove(name), undefined);
  },
  /** Copies all files of the private folder into the public one (right after the user granted it) and checks that every file arrived: no access gives error.publicFolderDenied, a missing file error.backupIncomplete. */
  async copyToSecondary() {
    const names = await primary.list();
    try {
      for (const name of names) {
        const data = await primary.read(name);
        if (data) await secondary.write(name, data);
      }
    } catch {
      throw new UserError('error.publicFolderDenied');
    }
    const copied = new Set(await secondary.list().catch(() => [] as string[]));
    if (!names.every((n) => copied.has(n))) throw new UserError('error.backupIncomplete');
  },
  /** Deletes all files in both folders; a failure of the public folder is reported (after the private one is empty), because "Konto löschen" promises both are gone. */
  async clear() {
    await primary.clear();
    await secondary.clear();
  },
});

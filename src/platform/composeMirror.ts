/** @file composeMirror.ts — Joins the private and the public mirror folder into one MirrorPort; the public folder is a bonus and may fail without stopping the backup. */
import type { MirrorPort } from './ports';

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
  /** Reads from the private folder, else from the public one. */
  async read(name) {
    return (await primary.read(name)) ?? (await optional(() => secondary.read(name), null));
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
  /** Deletes all files in both folders. */
  async clear() {
    await primary.clear();
    await optional(() => secondary.clear(), undefined);
  },
});

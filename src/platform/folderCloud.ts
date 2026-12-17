/** @file folderCloud.ts — Backup in a folder the user picked once (Android Storage Access Framework): a OneDrive, Nextcloud or Dropbox sync folder uploads it. */
import type { BackupCloudPort } from './ports';

/** The few file operations on a SAF folder (real adapter in platform/expo/safAccess.ts). */
export type SafAccess = {
  list(dirUri: string): Promise<{ name: string; uri: string }[]>;
  read(uri: string): Promise<Uint8Array>;
  write(dirUri: string, name: string, data: Uint8Array): Promise<void>;
  remove(uri: string): Promise<void>;
};

/**
 * Creates the folder provider.
 * @param saf File access. @param folderUri Folder the user picked.
 */
export const createFolderCloud = (saf: SafAccess, folderUri: string): BackupCloudPort => {
  /**
   * Finds one file in the folder.
   * @param name File name.
   */
  const find = async (name: string) => (await saf.list(folderUri)).find((f) => f.name === name) ?? null;

  return {
    signIn: async () => folderUri,
    signOut: async () => undefined,
    signedInName: () => null,
    list: async () => (await saf.list(folderUri)).map((f) => f.name),
    /** Writes the new content under a temporary name first, so a failure leaves the old file as it was; only then the old file is replaced. */
    async upload(name, data) {
      const existing = await find(name);
      if (!existing) { await saf.write(folderUri, name, data); return; }
      const temp = `${name}.neu`;
      const leftover = await find(temp);
      if (leftover) await saf.remove(leftover.uri);
      await saf.write(folderUri, temp, data);
      await saf.remove(existing.uri);
      await saf.write(folderUri, name, data);
      const written = await find(temp);
      if (written) await saf.remove(written.uri);
    },
    async download(name) {
      const file = await find(name);
      return file ? saf.read(file.uri) : null;
    },
    async remove(name) {
      const file = await find(name);
      if (file) await saf.remove(file.uri);
    },
  };
};

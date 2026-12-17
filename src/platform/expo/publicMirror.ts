/** @file publicMirror.ts — Second local copy of the encrypted backup files in the public folder Documents/FuxPost (Android, granted once by the user), which stays when the app is deleted. */
import { Directory, File } from 'expo-file-system';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import type { MirrorPort } from '../ports';
import { isOwnBackupFile } from '../../domain/backupName';
import { FIXED_FOLDER_URI, pickSyncFolder } from './safAccess';

const URI_NAME = 'fuxpost-public-mirror-uri';

/** True where the system offers a permanent folder permission. */
export const publicMirrorSupported = Platform.OS === 'android';

/** The granted folder, or null when nothing was granted yet. */
const grantedFolder = async (): Promise<Directory | null> => {
  const uri = publicMirrorSupported ? await SecureStore.getItemAsync(URI_NAME) : null;
  return uri ? new Directory(uri) : null;
};

/** Files of the granted folder by name. */
const filesOf = (dir: Directory): File[] => dir.list().filter((e): e is File => e instanceof File);

/**
 * Asks once for the folder (the picker opens in Documents/FuxPost) and remembers it.
 * Returns true when the user granted it.
 */
export const grantPublicMirror = async (): Promise<boolean> => {
  const uri = await pickSyncFolder(FIXED_FOLDER_URI);
  if (!uri) return false;
  await SecureStore.setItemAsync(URI_NAME, uri);
  return true;
};

/** True when a public folder was granted. */
export const hasPublicMirror = async (): Promise<boolean> => (await grantedFolder()) !== null;

/** Public mirror folder; without a grant every call does nothing. */
export const expoPublicMirror: MirrorPort = {
  /** Writes (or replaces) one file. */
  async write(name, data) {
    const dir = await grantedFolder();
    if (!dir) return;
    filesOf(dir).filter((f) => f.name === name).forEach((f) => f.delete());
    await dir.createFile(name, 'application/octet-stream').write(data);
  },
  /** Returns the bytes of a file or null. */
  async read(name) {
    const dir = await grantedFolder();
    return (dir && filesOf(dir).find((f) => f.name === name)?.bytes()) || null;
  },
  /** Lists the file names. */
  async list() {
    const dir = await grantedFolder();
    return dir ? filesOf(dir).map((f) => f.name) : [];
  },
  /** Deletes one file. */
  async remove(name) {
    const dir = await grantedFolder();
    if (dir) filesOf(dir).filter((f) => f.name === name).forEach((f) => f.delete());
  },
  /** Returns the last change of a file in ms, or null. */
  async modifiedAt(name) {
    const dir = await grantedFolder();
    return (dir && filesOf(dir).find((f) => f.name === name)?.modificationTime) ?? null;
  },
  /** Deletes all files and forgets the grant, so a new account asks for the folder again (a revoked permission cannot be cleaned and is let go). */
  async clear() {
    const dir = await grantedFolder();
    try {
      // Only files that can come from this app; other documents in the folder stay.
      if (dir) filesOf(dir).filter((f) => isOwnBackupFile(f.name)).forEach((f) => f.delete());
    } finally {
      await SecureStore.deleteItemAsync(URI_NAME);
    }
  },
};

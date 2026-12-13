/** @file safAccess.ts — File access to the sync folder the user picked once (Android Storage Access Framework) via expo-file-system. */
import { Directory, File } from 'expo-file-system';
import { Platform } from 'react-native';
import type { SafAccess } from '../folderCloud';
import { UserError } from '../../domain/userError';

/**
 * Directory object for a folder URI; only Android offers a permanent folder permission.
 * @param uri Folder URI from the picker.
 */
const folder = (uri: string): Directory => {
  if (Platform.OS !== 'android') throw new UserError('backup.folderUnsupported');
  return new Directory(uri);
};

/** Real folder access. */
export const expoSaf: SafAccess = {
  /** Names and URIs of the files in the folder. */
  async list(dirUri) {
    return folder(dirUri).list().filter((e): e is File => e instanceof File).map((f) => ({ name: f.name, uri: f.uri }));
  },
  /** Reads a file as bytes. */
  async read(uri) {
    return new File(uri).bytes();
  },
  /** Creates a new file in the folder with the bytes. */
  async write(dirUri, name, data) {
    const file = folder(dirUri).createFile(name, 'application/octet-stream');
    await file.write(data);
  },
  /** Deletes a file. */
  async remove(uri) {
    new File(uri).delete();
  },
};

/** Lets the user pick the sync folder; returns its URI or null when cancelled. */
export const pickSyncFolder = async (): Promise<string | null> => {
  if (Platform.OS !== 'android') throw new UserError('backup.folderUnsupported');
  try {
    return (await Directory.pickDirectoryAsync()).uri;
  } catch {
    return null;
  }
};

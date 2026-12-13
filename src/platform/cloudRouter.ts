/** @file cloudRouter.ts — One BackupCloudPort that forwards every call to the provider chosen at that moment (Google Drive, folder, WebDAV). */
import type { BackupCloudPort } from './ports';

/**
 * Creates the router.
 * @param select Returns the current provider; asked on every call.
 */
export const createCloudRouter = (select: () => BackupCloudPort): BackupCloudPort => ({
  signIn: () => select().signIn(),
  signOut: () => select().signOut(),
  list: () => select().list(),
  upload: (name, data) => select().upload(name, data),
  download: (name) => select().download(name),
  remove: (name) => select().remove(name),
});

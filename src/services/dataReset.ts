/** @file dataReset.ts — "Alle Daten löschen": removes letters, images, notifications, profile, settings, the account, the backup key and the AI key (spec P6); the Drive copy stays. */
import type { ServiceDeps } from './deps';

/**
 * Irreversibly deletes all local data; the UI asks twice before calling this.
 * @param deps Services.
 */
export const wipeEverything = async (deps: ServiceDeps, options: { keepFiles?: boolean } = {}): Promise<void> => {
  for (const r of await deps.repo.listAllReminders()) await deps.notifications.cancel(r.notificationId);
  if (!options.keepFiles) for (const p of await deps.repo.listAllPages()) await deps.files.delete(p.imagePath);
  await deps.repo.wipeAll();
  await clearDeviceKeys(deps);
};

/**
 * Removes the keys and the account of this phone (not the database).
 * @param deps Services.
 */
export const clearDeviceKeys = async (deps: ServiceDeps): Promise<void> => {
  // Without the key the empty phone can never overwrite the backup in Google Drive.
  await deps.backupKey.clear();
  await deps.aiKey.clear();
  await deps.account.clear();
  await deps.backupCredentials.clear();
};

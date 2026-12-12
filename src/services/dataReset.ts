/** @file dataReset.ts — "Alle Daten löschen": removes letters, images, notifications, profile and settings (spec P6). */
import type { ServiceDeps } from './deps';

/**
 * Irreversibly deletes all local data; the UI asks twice before calling this.
 * @param deps Services.
 */
export const wipeEverything = async (deps: ServiceDeps): Promise<void> => {
  for (const r of await deps.repo.listAllReminders()) await deps.notifications.cancel(r.notificationId);
  for (const p of await deps.repo.listAllPages()) await deps.files.delete(p.imagePath);
  await deps.repo.wipeAll();
};

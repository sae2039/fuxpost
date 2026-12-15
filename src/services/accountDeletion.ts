/** @file accountDeletion.ts — "Konto löschen": after a confirmation, removes the cloud copy, the local mirror and all local data for good; any failure before the local part leaves everything as it was. */
import { UserError } from '../domain/userError';
import { deleteCloudBackup } from './backupService';
import { wipeEverything } from './dataReset';
import type { ServiceDeps } from './deps';

/**
 * Deletes the account and all data everywhere.
 * @param deps Services. @param confirm Asks the owner (fingerprint, Face ID or PIN); false cancels.
 */
export const deleteAccountEverywhere = async (deps: ServiceDeps, confirm: () => Promise<boolean>): Promise<'deleted' | 'cancelled'> => {
  const backup = (await deps.repo.getSettings()).backup;
  if (backup.enabled && !(await deps.network.isOnline())) throw new UserError('delete.offline');
  if (!(await confirm())) return 'cancelled';
  if (backup.enabled) {
    try {
      await deleteCloudBackup(deps);
    } catch {
      throw new UserError('delete.cloudFailed');
    }
  }
  await deps.mirror.clear();
  await wipeEverything(deps);
  await deps.dataKeyStore.clear();
  await deps.cloud.signOut().catch(() => undefined);
  return 'deleted';
};

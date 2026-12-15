/** @file accountDeletion.test.ts — Tests "Konto löschen": confirmed deletion removes cloud, mirror and local data; a cancelled, offline or failed deletion changes nothing. */
import { deleteAccountEverywhere } from '../accountDeletion';
import { setupBackup, restoreFromMirror } from '../backupService';
import { wipeEverything } from '../dataReset';
import { composeMirror } from '../../platform/composeMirror';
import type { MirrorPort } from '../../platform/ports';
import { createServiceTestDeps } from '../testing/testDeps';
import { makeLetter, makeSender } from '../../domain/__tests__/fixtures';

/** Key of the UserError a promise rejects with, or null. */
const rejectKey = async (p: Promise<unknown>): Promise<string | null> => {
  try { await p; return null; } catch (e) { return (e as { key?: string }).key ?? null; }
};

/** Signed-in phone with one letter, its page, a finished backup. */
const phone = async () => {
  const deps = await createServiceTestDeps();
  await deps.account.set({ email: 'ali@example.com', provider: 'google', hash: null, salt: null });
  await deps.repo.saveSettings({ ...(await deps.repo.getSettings()), signedIn: true });
  await deps.repo.saveSender(makeSender());
  await deps.repo.saveLetter(makeLetter({ dueDate: '2026-11-25' }));
  await deps.repo.savePage({ id: 'p1', letterId: 'l1', number: 1, imagePath: 'file://p1.jpg', ocrConfidence: 0.9 });
  await setupBackup(deps, { provider: 'google' }, '1234');
  return deps;
};

describe('deleteAccountEverywhere', () => {
  it('deletes_cloud_mirror_local', async () => {
    const deps = await phone();
    expect(deps.cloud.files.size).toBeGreaterThan(0);
    expect(await deleteAccountEverywhere(deps, async () => true)).toBe('deleted');
    expect(deps.cloud.files.size).toBe(0);
    expect(await deps.mirror.list()).toEqual([]);
    expect(await deps.repo.listLetters()).toEqual([]);
    expect(await deps.repo.listAllPages()).toEqual([]);
    expect(deps.account.account).toBeNull();
    expect(deps.backupKey.key).toBeNull();
    expect(deps.cloud.signedIn).toBe(false);
  });
  it('cancelled_deletes_nothing', async () => {
    const deps = await phone();
    expect(await deleteAccountEverywhere(deps, async () => false)).toBe('cancelled');
    expect(deps.cloud.files.size).toBeGreaterThan(0);
    expect(await deps.repo.listLetters()).toHaveLength(1);
  });
  it('offline_aborts', async () => {
    const deps = await phone();
    deps.network.online = false;
    let asked = false;
    expect(await rejectKey(deleteAccountEverywhere(deps, async () => { asked = true; return true; }))).toBe('delete.offline');
    expect(asked).toBe(false);
    expect(await deps.repo.listLetters()).toHaveLength(1);
    expect(deps.cloud.files.size).toBeGreaterThan(0);
  });
  it('cloud_failure_aborts_local', async () => {
    const deps = await phone();
    deps.cloud.remove = async () => { throw new Error('Drive down'); };
    expect(await rejectKey(deleteAccountEverywhere(deps, async () => true))).toBe('delete.cloudFailed');
    expect(await deps.repo.listLetters()).toHaveLength(1);
    expect(await deps.mirror.list()).not.toEqual([]);
  });
  it('without_backup_deletes_local_only', async () => {
    const deps = await createServiceTestDeps();
    await deps.repo.saveLetter(makeLetter({ dueDate: '2026-11-25' }));
    expect(await deleteAccountEverywhere(deps, async () => true)).toBe('deleted');
    expect(await deps.repo.listLetters()).toEqual([]);
  });
});

describe('App löschen ist nicht Konto löschen', () => {
  it('sicherung_bleibt_nach_lokalem_datenverlust', async () => {
    const deps = await phone();
    await wipeEverything(deps);
    expect(deps.cloud.files.size).toBeGreaterThan(0);
    expect(await deps.mirror.list()).toContain('snapshot.fxb');
    expect(await restoreFromMirror(deps, '1234')).toEqual({ letters: 1 });
  });
});

describe('öffentlicher Ordner beim Konto löschen', () => {
  it('fehler_beim_leeren_wird_gemeldet_statt_verschluckt', async () => {
    const deps = await phone();
    const fail = async (): Promise<never> => { throw new Error('kein Zugriff'); };
    const broken: MirrorPort = { write: fail, read: fail, list: fail, remove: fail, clear: fail };
    deps.mirror = composeMirror(deps.mirror, broken) as typeof deps.mirror;
    await expect(deleteAccountEverywhere(deps, async () => true)).rejects.toThrow('kein Zugriff');
  });
});

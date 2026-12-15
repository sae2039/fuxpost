/** @file mirrorService.test.ts — Tests the local mirror of the encrypted backup: written with every backup, found after a reinstall, restored with the backup password or the 24 words. */
import { setupBackup, runBackup, cloudHasBackup, restoreFromMirror } from '../backupService';
import { hasLocalMirror } from '../mirrorService';
import { setupLock } from '../keyService';
import { WrongBackupPassword } from '../../domain/backupCrypto';
import { createServiceTestDeps, type TestServiceDeps } from '../testing/testDeps';
import { makeLetter, makeSender } from '../../domain/__tests__/fixtures';

const PASSWORD = 'geheim123';

/** Phone with one letter and its page, backup set up. */
const phoneWithBackup = async (withLock = false) => {
  const deps = await createServiceTestDeps();
  const lock = withLock ? await setupLock(deps, '1234') : null;
  await deps.repo.saveSender(makeSender());
  await deps.repo.saveLetter(makeLetter({ dueDate: '2026-11-25' }));
  await deps.repo.savePage({ id: 'p1', letterId: 'l1', number: 1, imagePath: 'file://p1.jpg', ocrConfidence: 0.9 });
  await setupBackup(deps, { provider: 'google' }, PASSWORD);
  return { deps, lock };
};

/** Fresh phone after a reinstall that still has the mirror files, but no cloud access. */
const reinstalled = async (old: TestServiceDeps) => {
  const deps = await createServiceTestDeps();
  deps.mirror.files = new Map(old.mirror.files);
  return deps;
};

describe('local mirror', () => {
  it('runBackup_writes_mirror', async () => {
    const { deps } = await phoneWithBackup();
    const names = await deps.mirror.list();
    expect(names).toContain('snapshot.fxb');
    expect(names).toContain('page-p1.fxb');
  });
  it('mirror_written_when_offline', async () => {
    const { deps } = await phoneWithBackup();
    await deps.mirror.clear();
    deps.network.online = false;
    expect(await runBackup(deps)).toBe('offline');
    expect(await deps.mirror.list()).toContain('snapshot.fxb');
  });
  it('stale_pages_leave_the_mirror', async () => {
    const { deps } = await phoneWithBackup();
    await deps.repo.wipeAll();
    await deps.repo.saveSettings({ ...(await deps.repo.getSettings()), backup: { ...(await deps.repo.getSettings()).backup, enabled: true, salt: 'aa'.repeat(16) } });
    await runBackup(deps);
    expect(await deps.mirror.list()).not.toContain('page-p1.fxb');
  });
  it('has_mirror', async () => {
    const deps = await createServiceTestDeps();
    expect(await hasLocalMirror(deps)).toBe(false);
    const { deps: old } = await phoneWithBackup();
    expect(await hasLocalMirror(old)).toBe(true);
  });
  it('restore_from_mirror_with_password', async () => {
    const { deps: old } = await phoneWithBackup();
    const fresh = await reinstalled(old);
    expect(await restoreFromMirror(fresh, { password: PASSWORD })).toEqual({ letters: 1 });
    expect(await fresh.repo.listLetters()).toHaveLength(1);
    expect(await fresh.repo.listAllPages()).toHaveLength(1);
    expect(fresh.files.contents.size).toBe(1);
  });
  it('restore_from_mirror_with_words', async () => {
    const { deps: old, lock } = await phoneWithBackup(true);
    await runBackup(old);
    const fresh = await reinstalled(old);
    expect(await restoreFromMirror(fresh, { words: lock?.recoveryWords })).toEqual({ letters: 1 });
  });
  it('restore_wrong_password_nothing_changed', async () => {
    const { deps: old } = await phoneWithBackup();
    const fresh = await reinstalled(old);
    await fresh.repo.saveLetter(makeLetter({ id: 'keep', dueDate: '2026-11-30' }));
    await expect(restoreFromMirror(fresh, { password: 'falsch1234' })).rejects.toBeInstanceOf(WrongBackupPassword);
    expect((await fresh.repo.listLetters()).map((l) => l.id)).toEqual(['keep']);
  });
  it('restore_wrong_words_nothing_changed', async () => {
    const { deps: old, lock } = await phoneWithBackup(true);
    await runBackup(old);
    const fresh = await reinstalled(old);
    await fresh.repo.saveLetter(makeLetter({ id: 'keep', dueDate: '2026-11-30' }));
    const wrong = [...(lock?.recoveryWords ?? []).slice(1), (lock?.recoveryWords ?? [])[0]];
    await expect(restoreFromMirror(fresh, { words: wrong })).rejects.toBeDefined();
    expect((await fresh.repo.listLetters()).map((l) => l.id)).toEqual(['keep']);
  });
  it('no_mirror_goes_to_cloud', async () => {
    const fresh = await createServiceTestDeps();
    expect(await hasLocalMirror(fresh)).toBe(false);
    const { deps: old } = await phoneWithBackup();
    fresh.cloud.files = old.cloud.files;
    expect(await cloudHasBackup(fresh, { provider: 'google' })).toBe(true);
  });
});

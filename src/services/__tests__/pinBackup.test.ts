/** @file pinBackup.test.ts — One PIN is the backup password: Google sign-up, restore from cloud and from the local mirror, new PIN. */
import { signInGoogle, completeGoogleSignUp } from '../accountService';
import { setupBackup, restoreBackup, restoreFromMirror, deleteCloudBackup } from '../backupService';
import { WrongBackupPassword } from '../../domain/backupCrypto';
import { createServiceTestDeps } from '../testing/testDeps';
import { makeLetter, makeSender } from '../../domain/__tests__/fixtures';

/** Phone with one letter and a backup protected by the given PIN. */
const phoneWithBackup = async (pin: string) => {
  const deps = await createServiceTestDeps();
  await deps.repo.saveSender(makeSender());
  await deps.repo.saveLetter(makeLetter());
  await setupBackup(deps, { provider: 'google' }, pin);
  return deps;
};

describe('PIN as backup password', () => {
  it('google_sign_up_rejects_a_bad_pin', async () => {
    const deps = await createServiceTestDeps();
    await expect(completeGoogleSignUp(deps, 'abc')).rejects.toMatchObject({ key: 'auth.pinInvalid' });
    expect(deps.account.account).toBeNull();
  });
  it('google_sign_up_with_pin_backs_up', async () => {
    const deps = await createServiceTestDeps();
    await completeGoogleSignUp(deps, '1234');
    expect(deps.mirror.files.has('snapshot.fxb')).toBe(true);
    expect(deps.cloud.files.has('snapshot.fxb')).toBe(true);
  });
  it('setup_backup_rejects_a_long_password', async () => {
    const deps = await createServiceTestDeps();
    await expect(setupBackup(deps, { provider: 'google' }, 'geheim123')).rejects.toMatchObject({ key: 'auth.pinInvalid' });
  });
  it('sign_in_cloud_has_backup', async () => {
    const old = await phoneWithBackup('1234');
    const phone = await createServiceTestDeps();
    phone.cloud.files = old.cloud.files;
    expect(await signInGoogle(phone)).toBe('needsRestore');
  });
  it('sign_in_only_local_mirror', async () => {
    const old = await phoneWithBackup('1234');
    const phone = await createServiceTestDeps();
    phone.mirror.files = new Map(old.mirror.files);
    expect(await signInGoogle(phone)).toBe('needsLocalRestore');
  });
  it('sign_in_nothing_anywhere', async () => {
    expect(await signInGoogle(await createServiceTestDeps())).toBe('needsPassword');
  });
  it('mirror_restore_with_pin', async () => {
    const old = await phoneWithBackup('1234');
    const fresh = await createServiceTestDeps();
    fresh.mirror.files = new Map(old.mirror.files);
    expect(await restoreFromMirror(fresh, '1234')).toEqual({ letters: 1 });
  });
  it('mirror_restore_with_wrong_pin_changes_nothing', async () => {
    const old = await phoneWithBackup('1234');
    const fresh = await createServiceTestDeps();
    fresh.mirror.files = new Map(old.mirror.files);
    await expect(restoreFromMirror(fresh, '9999')).rejects.toBeInstanceOf(WrongBackupPassword);
    expect(await fresh.repo.listLetters()).toHaveLength(0);
  });
  it('cloud_restore_wrong_pin_changes_nothing', async () => {
    const old = await phoneWithBackup('1234');
    const fresh = await createServiceTestDeps();
    fresh.cloud.files = old.cloud.files;
    await expect(restoreBackup(fresh, { provider: 'google' }, '9999')).rejects.toBeInstanceOf(WrongBackupPassword);
    expect(await fresh.repo.listLetters()).toHaveLength(0);
  });
  it('no_recovery_file_in_the_mirror', async () => {
    const deps = await phoneWithBackup('1234');
    expect([...deps.mirror.files.keys()]).not.toContain('recovery.fxk');
  });
  it('new_pin_replaces_the_old_one_everywhere', async () => {
    const deps = await phoneWithBackup('1234');
    await deps.repo.savePage({ id: 'p1', letterId: 'l1', number: 1, imagePath: 'file://p1.jpg', ocrConfidence: 0.9 });
    deps.files.contents.set('file://p1.jpg', new Uint8Array([1, 2, 3]));
    await setupBackup(deps, { provider: 'google' }, '1234');
    await setupBackup(deps, { provider: 'google' }, '4321');
    const viaMirror = await createServiceTestDeps();
    viaMirror.mirror.files = new Map(deps.mirror.files);
    await expect(restoreFromMirror(viaMirror, '1234')).rejects.toBeInstanceOf(WrongBackupPassword);
    expect(await restoreFromMirror(viaMirror, '4321')).toEqual({ letters: 1 });
    const viaCloud = await createServiceTestDeps();
    viaCloud.cloud.files = deps.cloud.files;
    expect(await restoreBackup(viaCloud, { provider: 'google' }, '4321')).toEqual({ letters: 1 });
  });
  it('delete_cloud_backup_empties_the_cloud', async () => {
    const deps = await phoneWithBackup('1234');
    await deleteCloudBackup(deps);
    expect(deps.cloud.files.size).toBe(0);
  });
});

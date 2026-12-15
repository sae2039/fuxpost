/** @file pinAndLock.test.ts — Lock after five quiet minutes with the system authentication, new PIN, start over, account deletion confirmation. */
import { createAppStore } from '../appStore';
import { createTestDependencies, type TestAppDeps } from '../testing/testAppDeps';
import { setupBackup, restoreFromMirror } from '../../services/backupService';
import { WrongBackupPassword } from '../../domain/backupCrypto';
import { makeLetter, makeSender } from '../../domain/__tests__/fixtures';
import { DEFAULT_SETTINGS } from '../../data/letterRepository';

const MIN = 60_000;

/** Onboarded phone whose last activity was `quiet` ms ago. */
const phone = async (quiet: number | null, lock = true): Promise<TestAppDeps> => {
  const deps = await createTestDependencies();
  const now = deps.clock.now().getTime();
  await deps.repo.saveSettings({ ...(await deps.repo.getSettings()), signedIn: true, onboardingDone: true, lockEnabled: lock, lastActiveAt: quiet === null ? null : now - quiet });
  return deps;
};

/** Lets the store's background write finish. */
const flush = () => new Promise((r) => setTimeout(r, 5));

const loaded = async (deps: TestAppDeps) => {
  const store = createAppStore(deps);
  await store.getState().load();
  return store;
};

describe('idle lock', () => {
  it('lock_is_on_by_default', () => {
    expect(DEFAULT_SETTINGS.lockEnabled).toBe(true);
  });
  it('not_locked_after_4_59', async () => {
    expect((await loaded(await phone(4 * MIN + 59_000))).getState().locked).toBe(false);
  });
  it('locked_after_5_01_even_after_a_restart', async () => {
    expect((await loaded(await phone(5 * MIN + 1_000))).getState().locked).toBe(true);
  });
  it('never_locked_without_system_authentication', async () => {
    const deps = await phone(10 * MIN);
    deps.biometrics.available = false;
    expect((await loaded(deps)).getState().locked).toBe(false);
  });
  it('never_locked_when_the_switch_is_off', async () => {
    expect((await loaded(await phone(10 * MIN, false))).getState().locked).toBe(false);
  });
  it('touch_writes_at_most_every_10_seconds', async () => {
    const deps = await phone(1000);
    const store = await loaded(deps);
    store.getState().touch();
    await flush();
    await store.getState().refresh();
    const first = store.getState().settings.lastActiveAt;
    deps.clock.current = new Date(deps.clock.current.getTime() + 5_000);
    store.getState().touch();
    await flush();
    await store.getState().refresh();
    expect(store.getState().settings.lastActiveAt).toBe(first);
    deps.clock.current = new Date(deps.clock.current.getTime() + 6_000);
    store.getState().touch();
    await flush();
    await store.getState().refresh();
    expect(store.getState().settings.lastActiveAt).toBe(deps.clock.now().getTime());
  });
  it('check_idle_lock_locks_in_the_foreground', async () => {
    const deps = await phone(1000);
    const store = await loaded(deps);
    expect(store.getState().locked).toBe(false);
    deps.clock.current = new Date(deps.clock.current.getTime() + 5 * MIN + 2_000);
    store.getState().checkIdleLock();
    expect(store.getState().locked).toBe(true);
  });
  it('touch_keeps_the_app_open', async () => {
    const deps = await phone(1000);
    const store = await loaded(deps);
    deps.clock.current = new Date(deps.clock.current.getTime() + 4 * MIN);
    store.getState().touch();
    await flush();
    deps.clock.current = new Date(deps.clock.current.getTime() + 4 * MIN);
    store.getState().checkIdleLock();
    expect(store.getState().locked).toBe(false);
  });
  it('failed_authentication_stays_locked', async () => {
    const deps = await phone(6 * MIN);
    deps.biometrics.succeeds = false;
    const store = await loaded(deps);
    expect(await store.getState().unlockWithBiometrics()).toBe(false);
    expect(store.getState().locked).toBe(true);
  });
  it('successful_authentication_unlocks', async () => {
    const deps = await phone(6 * MIN);
    deps.biometrics.succeeds = true;
    const store = await loaded(deps);
    expect(await store.getState().unlockWithBiometrics()).toBe(true);
    expect(store.getState().locked).toBe(false);
  });
});

/** Phone with one letter and a backup with PIN 1234. */
const phoneWithBackup = async () => {
  const deps = await phone(null, false);
  await deps.repo.saveSender(makeSender());
  await deps.repo.saveLetter(makeLetter());
  await deps.account.set({ email: 'ali@example.com', provider: 'google', hash: null, salt: null });
  await setupBackup(deps, { provider: 'google' }, '1234');
  return deps;
};

describe('PIN change and start over', () => {
  it('change_needs_the_system_confirmation', async () => {
    const deps = await phoneWithBackup();
    deps.biometrics.succeeds = false;
    const store = await loaded(deps);
    expect(await store.getState().changeBackupPin('4321')).not.toBeNull();
    const probe = await createTestDependencies();
    probe.mirror.files = new Map(deps.mirror.files);
    expect(await restoreFromMirror(probe, '1234')).toEqual({ letters: 1 });
  });
  it('change_with_confirmation_uses_the_new_pin', async () => {
    const deps = await phoneWithBackup();
    deps.biometrics.succeeds = true;
    const store = await loaded(deps);
    expect(await store.getState().changeBackupPin('4321')).toBeNull();
    const probe = await createTestDependencies();
    probe.mirror.files = new Map(deps.mirror.files);
    await expect(restoreFromMirror(probe, '1234')).rejects.toBeInstanceOf(WrongBackupPassword);
    expect(await restoreFromMirror(probe, '4321')).toEqual({ letters: 1 });
  });
  it('change_while_signed_out_backs_up_with_the_new_pin_and_signs_in', async () => {
    const deps = await phoneWithBackup();
    deps.biometrics.succeeds = true;
    await deps.repo.saveSettings({ ...(await deps.repo.getSettings()), signedIn: false });
    const store = await loaded(deps);
    expect(await store.getState().changeBackupPin('4321')).toBeNull();
    expect(store.getState().settings.signedIn).toBe(true);
    const probe = await createTestDependencies();
    probe.mirror.files = new Map(deps.mirror.files);
    expect(await restoreFromMirror(probe, '4321')).toEqual({ letters: 1 });
  });
  it('change_rejects_a_bad_pin', async () => {
    const deps = await phoneWithBackup();
    deps.biometrics.succeeds = true;
    expect(await (await loaded(deps)).getState().changeBackupPin('12')).not.toBeNull();
  });
  it('start_over_removes_the_old_backup_and_sets_the_new_pin', async () => {
    const deps = await phoneWithBackup();
    const store = await loaded(deps);
    expect(await store.getState().startOverWithNewPin('4321')).toBeNull();
    const probe = await createTestDependencies();
    probe.mirror.files = new Map(deps.mirror.files);
    await expect(restoreFromMirror(probe, '1234')).rejects.toBeInstanceOf(WrongBackupPassword);
    expect(await restoreFromMirror(probe, '4321')).toEqual({ letters: 1 });
  });
});

describe('delete account confirmation', () => {
  it('refused_authentication_deletes_nothing', async () => {
    const deps = await phoneWithBackup();
    deps.biometrics.succeeds = false;
    const store = await loaded(deps);
    expect(await store.getState().deleteAccount()).toBe('cancelled');
    expect(await deps.repo.listLetters()).toHaveLength(1);
  });
  it('accepted_authentication_deletes', async () => {
    const deps = await phoneWithBackup();
    deps.biometrics.succeeds = true;
    const store = await loaded(deps);
    expect(await store.getState().deleteAccount()).toBeNull();
    expect(await deps.repo.listLetters()).toEqual([]);
  });
  it('without_system_authentication_deletes_after_the_tap', async () => {
    const deps = await phoneWithBackup();
    deps.biometrics.available = false;
    const store = await loaded(deps);
    expect(await store.getState().deleteAccount()).toBeNull();
  });
});

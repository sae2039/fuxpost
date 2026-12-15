/** @file keyService.test.ts — Tests the data key service: set up with a PIN, unlock, wrong-PIN lock, reset with the recovery words. */
import { setupLock, unlockWithPin, resetPin, remainingLockSeconds } from '../keyService';
import { createServiceTestDeps } from '../testing/testDeps';

/** Key of the UserError a promise rejects with, or null. */
const rejectKey = async (p: Promise<unknown>): Promise<string | null> => {
  try { await p; return null; } catch (e) { return (e as { key?: string }).key ?? null; }
};

describe('keyService', () => {
  it('setup_creates_wrapped_keys', async () => {
    const deps = await createServiceTestDeps();
    const { dataKey, recoveryWords } = await setupLock(deps, '1234');
    expect(dataKey).toHaveLength(32);
    expect(recoveryWords).toHaveLength(24);
    expect(deps.dataKeyStore.value?.pin).toBeTruthy();
    expect(deps.dataKeyStore.value?.recovery).toBeTruthy();
  });
  it('unlock_right_pin', async () => {
    const deps = await createServiceTestDeps();
    const { dataKey } = await setupLock(deps, '1234');
    expect(await unlockWithPin(deps, '1234')).toEqual(dataKey);
  });
  it('unlock_wrong_pin_null', async () => {
    const deps = await createServiceTestDeps();
    await setupLock(deps, '1234');
    expect(await unlockWithPin(deps, '1235')).toBeNull();
  });
  it('unlock_without_setup_null', async () => {
    const deps = await createServiceTestDeps();
    expect(await unlockWithPin(deps, '1234')).toBeNull();
  });
  it('five_wrong_pins_lock_30s', async () => {
    const deps = await createServiceTestDeps();
    const { dataKey } = await setupLock(deps, '1234');
    for (let i = 0; i < 5; i += 1) expect(await unlockWithPin(deps, '0000')).toBeNull();
    expect(await remainingLockSeconds(deps)).toBe(30);
    expect(await unlockWithPin(deps, '1234')).toBeNull();
    deps.clock.current = new Date(deps.clock.current.getTime() + 31_000);
    expect(await remainingLockSeconds(deps)).toBe(0);
    expect(await unlockWithPin(deps, '1234')).toEqual(dataKey);
  });
  it('right_pin_resets_attempts', async () => {
    const deps = await createServiceTestDeps();
    await setupLock(deps, '1234');
    for (let i = 0; i < 4; i += 1) await unlockWithPin(deps, '0000');
    await unlockWithPin(deps, '1234');
    for (let i = 0; i < 4; i += 1) await unlockWithPin(deps, '0000');
    expect(await remainingLockSeconds(deps)).toBe(0);
  });
  it('reset_pin_with_words', async () => {
    const deps = await createServiceTestDeps();
    const { dataKey, recoveryWords } = await setupLock(deps, '1234');
    const next = await resetPin(deps, { words: recoveryWords }, '4321');
    expect(next.dataKey).toEqual(dataKey);
    expect(await unlockWithPin(deps, '1234')).toBeNull();
    expect(await unlockWithPin(deps, '4321')).toEqual(dataKey);
  });
  it('reset_pin_with_wrong_words_fails', async () => {
    const deps = await createServiceTestDeps();
    const first = await setupLock(deps, '1234');
    const wrong = [...first.recoveryWords.slice(1), first.recoveryWords[0]];
    expect(await rejectKey(resetPin(deps, { words: wrong }, '4321'))).not.toBeNull();
    expect(await unlockWithPin(deps, '1234')).toEqual(first.dataKey);
  });
  it('legacy_user_without_keys', async () => {
    const deps = await createServiceTestDeps();
    const legacy = new Uint8Array(32).fill(7);
    const { dataKey } = await setupLock(deps, '1234', legacy);
    expect(dataKey).toEqual(legacy);
    expect(await unlockWithPin(deps, '1234')).toEqual(legacy);
  });
});

/** @file keyService.ts — The lock keys: set up the data key with a PIN and a 24-word recovery key, unlock with the PIN (5 wrong tries lock for 30 seconds), reset the PIN with the words. */
import { bytesToHex, hexToBytes } from '@noble/hashes/utils.js';
import { keyFromPin, keyFromRecoveryWords, newDataKey, newRecoveryWords, unwrapKey, wrapKey } from '../domain/dataKey';
import { isValidPinFormat } from '../domain/pin';
import { UserError } from '../domain/userError';
import type { WrappedKeys } from '../platform/ports';
import type { ServiceDeps } from './deps';

/** What the lock needs: random bytes, the wrapped-key store and the clock (usable before the database is open). */
export type LockDeps = Pick<ServiceDeps, 'crypto' | 'dataKeyStore' | 'clock'>;

const SALT_LENGTH = 16;
const NONCE_LENGTH = 12;
const MAX_ATTEMPTS = 5;
const LOCK_SECONDS = 30;

/** The data key and the words that were created with it (shown to the user once). */
export type LockSetup = { dataKey: Uint8Array; recoveryWords: string[] };

/** What proves the owner when the PIN is forgotten. */
export type RecoverySecret = { words?: string[] };

/**
 * Creates the wrapped keys for a PIN; keeps an existing data key (a phone that was set up before the lock existed), otherwise makes a new one.
 * @param deps Services. @param pin Four digits. @param existingKey Data key to keep.
 */
export const setupLock = async (deps: LockDeps, pin: string, existingKey?: Uint8Array): Promise<LockSetup> => {
  if (!isValidPinFormat(pin)) throw new UserError('lock.wrongSecret');
  const random = (n: number): Uint8Array => deps.crypto.randomBytes(n);
  const dataKey = existingKey ?? newDataKey(random);
  const pinSalt = random(SALT_LENGTH);
  const recoveryWords = newRecoveryWords(random);
  const recoveryKey = keyFromRecoveryWords(recoveryWords);
  const keys: WrappedKeys = {
    pin: bytesToHex(wrapKey(await keyFromPin(pin, pinSalt), dataKey, random(NONCE_LENGTH))),
    pinSalt: bytesToHex(pinSalt),
    recovery: bytesToHex(wrapKey(recoveryKey, dataKey, random(NONCE_LENGTH))),
    recoveryKey: bytesToHex(recoveryKey),
    attempts: 0,
    lockedUntil: null,
  };
  await deps.dataKeyStore.set(keys);
  return { dataKey, recoveryWords };
};

/**
 * Seconds the PIN pad is still locked after too many wrong tries (0 = open).
 * @param deps Services.
 */
export const remainingLockSeconds = async (deps: LockDeps): Promise<number> => {
  const until = (await deps.dataKeyStore.get())?.lockedUntil;
  if (!until) return 0;
  return Math.max(0, Math.ceil((new Date(until).getTime() - deps.clock.now().getTime()) / 1000));
};

/**
 * Opens the data key with the PIN; null for a wrong PIN, a locked pad or a phone without keys.
 * @param deps Services. @param pin Entered PIN.
 */
export const unlockWithPin = async (deps: LockDeps, pin: string): Promise<Uint8Array | null> => {
  const keys = await deps.dataKeyStore.get();
  if (!keys || !isValidPinFormat(pin) || (await remainingLockSeconds(deps)) > 0) return null;
  try {
    const dataKey = unwrapKey(await keyFromPin(pin, hexToBytes(keys.pinSalt)), hexToBytes(keys.pin));
    await deps.dataKeyStore.set({ ...keys, attempts: 0, lockedUntil: null });
    return dataKey;
  } catch {
    const attempts = keys.attempts + 1;
    const lock = attempts >= MAX_ATTEMPTS;
    await deps.dataKeyStore.set({
      ...keys,
      attempts: lock ? 0 : attempts,
      lockedUntil: lock ? new Date(deps.clock.now().getTime() + LOCK_SECONDS * 1000).toISOString() : keys.lockedUntil,
    });
    return null;
  }
};

/**
 * Sets a new PIN after the owner proved with the 24 words; the data stays readable, a new recovery key is made.
 * @param deps Services. @param secret The 24 words. @param newPin New PIN.
 */
export const resetPin = async (deps: LockDeps, secret: RecoverySecret, newPin: string): Promise<LockSetup> => {
  const keys = await deps.dataKeyStore.get();
  if (!keys) throw new UserError('lock.wrongSecret');
  const dataKey = unwrapKey(keyFromRecoveryWords(secret.words ?? []), hexToBytes(keys.recovery));
  return setupLock(deps, newPin, dataKey);
};

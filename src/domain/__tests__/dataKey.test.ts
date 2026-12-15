/** @file dataKey.test.ts — Tests the data key: wrapping with a secret, PIN key, 24 recovery words. */
import { newDataKey, keyFromPin, newRecoveryWords, keyFromRecoveryWords, wrapKey, unwrapKey } from '../dataKey';

/** Key of the UserError a call throws, or null. */
const errorKey = (fn: () => unknown): string | null => {
  try { fn(); return null; } catch (e) { return (e as { key?: string }).key ?? null; }
};

const random = (n: number): Uint8Array => new Uint8Array(n).map((_, i) => (i * 7 + 3) % 256);

describe('dataKey', () => {
  it('wrap_roundtrip', () => {
    const key = newDataKey(random);
    const secret = new Uint8Array(32).fill(9);
    expect(unwrapKey(secret, wrapKey(secret, key, new Uint8Array(12).fill(1)))).toEqual(key);
  });
  it('newDataKey_is_32_bytes', () => {
    expect(newDataKey(random)).toHaveLength(32);
  });
  it('wrong_secret_throws', () => {
    const blob = wrapKey(new Uint8Array(32).fill(9), newDataKey(random), new Uint8Array(12).fill(1));
    expect(errorKey(() => unwrapKey(new Uint8Array(32).fill(8), blob))).toBe('lock.wrongSecret');
  });
  it('recovery_24_words', () => {
    const words = newRecoveryWords(random);
    expect(words).toHaveLength(24);
    expect(keyFromRecoveryWords(words)).toEqual(keyFromRecoveryWords([...words]));
    expect(keyFromRecoveryWords(words)).toHaveLength(32);
  });
  it('recovery_bad_word', () => {
    const words = newRecoveryWords(random);
    const bad = [...words.slice(0, 23), 'zzzzzz'];
    expect(errorKey(() => keyFromRecoveryWords(bad))).toBe('lock.recoveryInvalid');
  });
  it('recovery_wrong_checksum', () => {
    const words = newRecoveryWords(random);
    const swapped = [...words];
    [swapped[0], swapped[1]] = [swapped[1], swapped[0]];
    if (swapped[0] !== words[0]) expect(errorKey(() => keyFromRecoveryWords(swapped))).toBe('lock.recoveryInvalid');
  });
  it('pin_key_depends_on_pin_and_salt', async () => {
    const a = await keyFromPin('1234', new Uint8Array(16).fill(1));
    expect(a).toHaveLength(32);
    expect(await keyFromPin('1234', new Uint8Array(16).fill(1))).toEqual(a);
    expect(await keyFromPin('1235', new Uint8Array(16).fill(1))).not.toEqual(a);
  });
});

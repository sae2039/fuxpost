/** @file backupCrypto.test.ts — Tests the password-derived key and the AES-GCM backup file format v2. */
import { keyFromPassword, encryptBackup, decryptBackup, readBackupSalt, WrongBackupPassword } from '../backupCrypto';

const SALT = new Uint8Array(16).fill(5);
const OTHER_SALT = new Uint8Array(16).fill(6);
const NONCE = new Uint8Array(12).fill(1);
const bytes = (s: string) => new TextEncoder().encode(s);

describe('keyFromPassword', () => {
  it('is stable for one password and salt, 32 bytes', async () => {
    const a = await keyFromPassword('geheim123', SALT);
    expect(a).toHaveLength(32);
    expect(await keyFromPassword('geheim123', SALT)).toEqual(a);
  });
  it('differs for another salt or password', async () => {
    const a = await keyFromPassword('geheim123', SALT);
    expect(await keyFromPassword('geheim123', OTHER_SALT)).not.toEqual(a);
    expect(await keyFromPassword('geheim124', SALT)).not.toEqual(a);
  });
});

describe('backup file v2', () => {
  it('round-trips, starts with version 2 and the salt, and hides the plain text', async () => {
    const key = await keyFromPassword('geheim123', SALT);
    const blob = encryptBackup(key, SALT, NONCE, bytes('Kfz-Steuer 187,00 €'));
    expect(blob[0]).toBe(2);
    expect(readBackupSalt(blob)).toEqual(SALT);
    expect(new TextDecoder().decode(decryptBackup(key, blob))).toBe('Kfz-Steuer 187,00 €');
    expect(new TextDecoder('latin1').decode(blob)).not.toContain('Kfz');
  });
  it('rejects a wrong key', async () => {
    const key = await keyFromPassword('geheim123', SALT);
    const wrong = await keyFromPassword('falsch1234', SALT);
    expect(() => decryptBackup(wrong, encryptBackup(key, SALT, NONCE, bytes('x')))).toThrow(WrongBackupPassword);
  });
  it('rejects changed bytes, an old format byte and a too short file', async () => {
    const key = await keyFromPassword('geheim123', SALT);
    const blob = encryptBackup(key, SALT, NONCE, bytes('Brief'));
    const changed = blob.slice();
    changed[changed.length - 1] ^= 1;
    expect(() => decryptBackup(key, changed)).toThrow(WrongBackupPassword);
    const old = blob.slice();
    old[0] = 1;
    expect(() => decryptBackup(key, old)).toThrow(WrongBackupPassword);
    expect(() => readBackupSalt(old)).toThrow(WrongBackupPassword);
    expect(() => readBackupSalt(new Uint8Array(5))).toThrow(WrongBackupPassword);
  });
});

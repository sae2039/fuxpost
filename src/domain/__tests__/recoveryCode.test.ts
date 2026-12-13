/** @file backupCrypto.test.ts — Tests the recovery code (12 words) and the AES-GCM encryption of backup files. */
import {
  createRecoveryCode, normalizeRecoveryCode, isValidRecoveryCode, keyFromRecoveryCode, encryptBackupV1, decryptBackupV1, WrongRecoveryCode,
} from '../recoveryCode';

const ENTROPY = new Uint8Array(16).fill(7);
const NONCE = new Uint8Array(12).fill(1);
const bytes = (s: string) => new TextEncoder().encode(s);

describe('recovery code', () => {
  it('turns 16 random bytes into 12 words', () => {
    const code = createRecoveryCode(ENTROPY);
    expect(code.split(' ')).toHaveLength(12);
    expect(isValidRecoveryCode(code)).toBe(true);
  });
  it('accepts extra spaces, capitals and line breaks', () => {
    const code = createRecoveryCode(ENTROPY);
    const messy = `  ${code.toUpperCase().split(' ').join('\n  ')}  `;
    expect(normalizeRecoveryCode(messy)).toBe(code);
    expect(isValidRecoveryCode(messy)).toBe(true);
  });
  it('rejects a typo through the checksum', () => {
    const words = createRecoveryCode(ENTROPY).split(' ');
    words[3] = words[3] === 'abandon' ? 'ability' : 'abandon';
    expect(isValidRecoveryCode(words.join(' '))).toBe(false);
    expect(isValidRecoveryCode('eins zwei drei')).toBe(false);
  });
  it('derives the same 32-byte key from the same code', () => {
    const code = createRecoveryCode(ENTROPY);
    const a = keyFromRecoveryCode(code);
    expect(a).toHaveLength(32);
    expect(keyFromRecoveryCode(` ${code.toUpperCase()} `)).toEqual(a);
    expect(keyFromRecoveryCode(createRecoveryCode(new Uint8Array(16).fill(8)))).not.toEqual(a);
  });
});

describe('backup encryption', () => {
  const key = keyFromRecoveryCode(createRecoveryCode(ENTROPY));
  it('round-trips and does not contain the plain text', () => {
    const blob = encryptBackupV1(key, NONCE, bytes('Kfz-Steuer 187,00 €'));
    expect(new TextDecoder().decode(blob)).not.toContain('Kfz-Steuer');
    expect(new TextDecoder().decode(decryptBackupV1(key, blob))).toBe('Kfz-Steuer 187,00 €');
  });
  it('refuses a wrong key', () => {
    const blob = encryptBackupV1(key, NONCE, bytes('geheim'));
    const other = keyFromRecoveryCode(createRecoveryCode(new Uint8Array(16).fill(9)));
    expect(() => decryptBackupV1(other, blob)).toThrow(WrongRecoveryCode);
  });
  it('refuses a tampered or foreign file', () => {
    const blob = encryptBackupV1(key, NONCE, bytes('geheim'));
    blob[blob.length - 1] ^= 1;
    expect(() => decryptBackupV1(key, blob)).toThrow(WrongRecoveryCode);
    expect(() => decryptBackupV1(key, bytes('kein Backup'))).toThrow(WrongRecoveryCode);
  });
});

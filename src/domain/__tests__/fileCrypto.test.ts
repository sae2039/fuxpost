/** @file fileCrypto.test.ts — Tests the encryption of local page images. */
import { encryptFile, decryptFile } from '../fileCrypto';

describe('fileCrypto', () => {
  const key = new Uint8Array(32).fill(5);
  it('file_roundtrip', () => {
    const plain = new Uint8Array([1, 2, 3, 250]);
    expect(decryptFile(key, encryptFile(key, new Uint8Array(12).fill(2), plain))).toEqual(plain);
  });
  it('tampered_fails', () => {
    const blob = encryptFile(key, new Uint8Array(12).fill(2), new Uint8Array([1, 2, 3]));
    blob[blob.length - 1] ^= 1;
    expect(() => decryptFile(key, blob)).toThrow();
  });
});

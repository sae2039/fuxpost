/** @file fileCrypto.ts — AES-256-GCM for the page images on the phone: [12-byte nonce][ciphertext + tag], key = the data key. */
import { gcm } from '@noble/ciphers/aes.js';

const NONCE_LENGTH = 12;

/**
 * Encrypts one file.
 * @param key 32-byte data key. @param nonce 12 fresh random bytes. @param plain Content.
 */
export const encryptFile = (key: Uint8Array, nonce: Uint8Array, plain: Uint8Array): Uint8Array => {
  const sealed = gcm(key, nonce).encrypt(plain);
  const out = new Uint8Array(NONCE_LENGTH + sealed.length);
  out.set(nonce, 0);
  out.set(sealed, NONCE_LENGTH);
  return out;
};

/**
 * Decrypts one file; throws when the key does not fit or the file was changed.
 * @param key 32-byte data key. @param blob File content.
 */
export const decryptFile = (key: Uint8Array, blob: Uint8Array): Uint8Array =>
  gcm(key, blob.slice(0, NONCE_LENGTH)).decrypt(blob.slice(NONCE_LENGTH));

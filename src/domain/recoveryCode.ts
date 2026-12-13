/** @file recoveryCode.ts — LEGACY (removed in task 2): Recovery code (12 BIP39 words, 128 bit) and AES-256-GCM encryption of backup files; nothing leaves the phone unencrypted. */
import { entropyToMnemonic, mnemonicToEntropy, validateMnemonic } from '@scure/bip39';
import { wordlist } from '@scure/bip39/wordlists/english.js';
import { gcm } from '@noble/ciphers/aes.js';
import { hkdf } from '@noble/hashes/hkdf.js';
import { sha256 } from '@noble/hashes/sha2.js';

/** Format byte at the start of every backup file. */
const FORMAT_VERSION = 1;
const NONCE_LENGTH = 12;
const KEY_INFO = new TextEncoder().encode('fuxpost-backup-v1');

/** Thrown when a backup cannot be decrypted: wrong code, damaged or foreign file. */
export class WrongRecoveryCode extends Error {
  /** Creates the error with a user-facing message. */
  constructor() {
    super('Der Wiederherstellungscode passt nicht zu dieser Sicherung.');
    this.name = 'WrongRecoveryCode';
  }
}

/**
 * Lower-cases the code and collapses all whitespace, so typed or pasted codes match.
 * @param code Code as the user typed it.
 */
export const normalizeRecoveryCode = (code: string): string => code.trim().toLowerCase().split(/\s+/).join(' ');

/**
 * Turns 16 random bytes into the 12-word recovery code.
 * @param entropy 16 bytes from a secure random source.
 */
export const createRecoveryCode = (entropy: Uint8Array): string => entropyToMnemonic(entropy, wordlist);

/**
 * True when the code has 12 known words and a correct checksum (catches most typos).
 * @param code Typed code.
 */
export const isValidRecoveryCode = (code: string): boolean => {
  const n = normalizeRecoveryCode(code);
  return n.split(' ').length === 12 && validateMnemonic(n, wordlist);
};

/**
 * Derives the 256-bit backup key from the code (HKDF-SHA256 over the 128-bit entropy).
 * @param code Valid recovery code.
 */
export const keyFromRecoveryCode = (code: string): Uint8Array =>
  hkdf(sha256, mnemonicToEntropy(normalizeRecoveryCode(code), wordlist), undefined, KEY_INFO, 32);

/**
 * Encrypts one backup file: [version][12-byte nonce][ciphertext + tag].
 * @param key 32-byte key. @param nonce 12 fresh random bytes (never reuse with the same key). @param plain Content.
 */
export const encryptBackupV1 = (key: Uint8Array, nonce: Uint8Array, plain: Uint8Array): Uint8Array => {
  const sealed = gcm(key, nonce).encrypt(plain);
  const out = new Uint8Array(1 + NONCE_LENGTH + sealed.length);
  out[0] = FORMAT_VERSION;
  out.set(nonce, 1);
  out.set(sealed, 1 + NONCE_LENGTH);
  return out;
};

/**
 * Decrypts a backup file; throws WrongRecoveryCode when the key does not fit or the file was changed.
 * @param key 32-byte key. @param blob File content.
 */
export const decryptBackupV1 = (key: Uint8Array, blob: Uint8Array): Uint8Array => {
  if (blob.length <= 1 + NONCE_LENGTH || blob[0] !== FORMAT_VERSION) throw new WrongRecoveryCode();
  try {
    return gcm(key, blob.slice(1, 1 + NONCE_LENGTH)).decrypt(blob.slice(1 + NONCE_LENGTH));
  } catch {
    throw new WrongRecoveryCode();
  }
};

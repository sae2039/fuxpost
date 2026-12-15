/** @file dataKey.ts — The data key K that protects database and page images: wrapped with a PIN key and with a 24-word recovery key. */
import { gcm } from '@noble/ciphers/aes.js';
import { scryptAsync } from '@noble/hashes/scrypt.js';
import { utf8ToBytes } from '@noble/hashes/utils.js';
import { entropyToMnemonic, mnemonicToEntropy } from '@scure/bip39';
import { wordlist } from '@scure/bip39/wordlists/english.js';
import { UserError } from './userError';

const SCRYPT = { N: 2 ** 14, r: 8, p: 1, dkLen: 32 };
const NONCE_LENGTH = 12;
const KEY_LENGTH = 32;
const WORDS = 24;

/** Random source (expo-crypto in the app, a fake in tests). */
type Random = (length: number) => Uint8Array;

/**
 * A fresh 256-bit data key.
 * @param random Random bytes.
 */
export const newDataKey = (random: Random): Uint8Array => random(KEY_LENGTH);

/**
 * Key from a PIN (scrypt).
 * @param pin Four digits. @param salt Random salt.
 */
export const keyFromPin = (pin: string, salt: Uint8Array): Promise<Uint8Array> => scryptAsync(utf8ToBytes(pin), salt, SCRYPT);

/**
 * 24 recovery words from 32 random bytes.
 * @param random Random bytes.
 */
export const newRecoveryWords = (random: Random): string[] => entropyToMnemonic(random(KEY_LENGTH), wordlist).split(' ');

/**
 * Recovery key (32 bytes) from the 24 words; throws a UserError for a wrong word, a wrong count or a wrong checksum.
 * @param words The words as typed.
 */
export const keyFromRecoveryWords = (words: string[]): Uint8Array => {
  const clean = words.map((w) => w.trim().toLowerCase()).filter(Boolean);
  if (clean.length !== WORDS) throw new UserError('lock.recoveryInvalid');
  try {
    return mnemonicToEntropy(clean.join(' '), wordlist);
  } catch {
    throw new UserError('lock.recoveryInvalid');
  }
};

/**
 * Encrypts a key with a secret: [12-byte nonce][ciphertext + tag].
 * @param secret 32-byte secret. @param key Key to protect. @param nonce 12 fresh random bytes.
 */
export const wrapKey = (secret: Uint8Array, key: Uint8Array, nonce: Uint8Array): Uint8Array => {
  const sealed = gcm(secret, nonce).encrypt(key);
  const out = new Uint8Array(NONCE_LENGTH + sealed.length);
  out.set(nonce, 0);
  out.set(sealed, NONCE_LENGTH);
  return out;
};

/**
 * Decrypts a wrapped key; throws a UserError when the secret does not fit.
 * @param secret 32-byte secret. @param blob Wrapped key.
 */
export const unwrapKey = (secret: Uint8Array, blob: Uint8Array): Uint8Array => {
  try {
    return gcm(secret, blob.slice(0, NONCE_LENGTH)).decrypt(blob.slice(NONCE_LENGTH));
  } catch {
    throw new UserError('lock.wrongSecret');
  }
};

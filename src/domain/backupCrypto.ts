/** @file backupCrypto.ts — Backup key from the user's backup password (scrypt) and AES-256-GCM encryption of backup files, format v2; nothing leaves the phone unencrypted. */
import { gcm } from '@noble/ciphers/aes.js';
import { scryptAsync } from '@noble/hashes/scrypt.js';
import { utf8ToBytes } from '@noble/hashes/utils.js';
import { UserError } from './userError';

/** Format byte at the start of every backup file; v2 carries the key salt in the header. */
const FORMAT_VERSION = 2;
const SALT_LENGTH = 16;
const NONCE_LENGTH = 12;
const HEADER_LENGTH = 1 + SALT_LENGTH + NONCE_LENGTH;
const SCRYPT = { N: 2 ** 14, r: 8, p: 1, dkLen: 32 };

/** Thrown when a backup cannot be read: wrong password, damaged or foreign file. */
export class WrongBackupPassword extends UserError {
  /** Creates the error with the user-facing message. */
  constructor() {
    super('backup.wrongPassword');
    this.name = 'WrongBackupPassword';
  }
}

/**
 * Derives the 256-bit backup key from the password.
 * @param password Backup password. @param salt 16 random bytes stored in every backup file.
 */
export const keyFromPassword = (password: string, salt: Uint8Array): Promise<Uint8Array> =>
  scryptAsync(utf8ToBytes(password.normalize('NFKC')), salt, SCRYPT);

/**
 * Encrypts one backup file: [version 2][16-byte salt][12-byte nonce][ciphertext + tag].
 * @param key 32-byte key. @param salt Salt the key was derived with. @param nonce 12 fresh random bytes. @param plain Content.
 */
export const encryptBackup = (key: Uint8Array, salt: Uint8Array, nonce: Uint8Array, plain: Uint8Array): Uint8Array => {
  const sealed = gcm(key, nonce).encrypt(plain);
  const out = new Uint8Array(HEADER_LENGTH + sealed.length);
  out[0] = FORMAT_VERSION;
  out.set(salt, 1);
  out.set(nonce, 1 + SALT_LENGTH);
  out.set(sealed, HEADER_LENGTH);
  return out;
};

/**
 * Salt from the header of a backup file; needed to derive the key before decrypting.
 * @param blob File content.
 */
export const readBackupSalt = (blob: Uint8Array): Uint8Array => {
  if (blob.length > HEADER_LENGTH && blob[0] > FORMAT_VERSION) throw new UserError('error.backupUnsupported');
  if (blob.length <= HEADER_LENGTH || blob[0] !== FORMAT_VERSION) throw new WrongBackupPassword();
  return blob.slice(1, 1 + SALT_LENGTH);
};

/**
 * Decrypts a backup file; throws WrongBackupPassword when the key does not fit or the file was changed.
 * @param key 32-byte key. @param blob File content.
 */
export const decryptBackup = (key: Uint8Array, blob: Uint8Array): Uint8Array => {
  readBackupSalt(blob);
  try {
    return gcm(key, blob.slice(1 + SALT_LENGTH, HEADER_LENGTH)).decrypt(blob.slice(HEADER_LENGTH));
  } catch {
    throw new WrongBackupPassword();
  }
};

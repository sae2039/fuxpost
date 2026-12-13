/** @file account.ts — E-Mail and password checks and the scrypt hash of the local account (no server: the hash stays in the Secure Store). */
import { scryptAsync } from '@noble/hashes/scrypt.js';
import { bytesToHex, hexToBytes, utf8ToBytes } from '@noble/hashes/utils.js';
import type { MessageKey } from '../i18n/translate';

const MIN_PASSWORD_LENGTH = 8;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const SCRYPT = { N: 2 ** 14, r: 8, p: 1, dkLen: 32 };

/**
 * Trims and lower-cases an e-mail address for storing and comparing.
 * @param email Address as typed.
 */
export const normalizeEmail = (email: string): string => email.trim().toLowerCase();

/**
 * Checks the e-mail format.
 * @param email Address as typed. @returns Error key or null.
 */
export const validateEmail = (email: string): MessageKey | null => (EMAIL_PATTERN.test(normalizeEmail(email)) ? null : 'auth.emailInvalid');

/**
 * Checks the password length (characters, not bytes).
 * @param password Password as typed. @returns Error key or null.
 */
export const validatePassword = (password: string): MessageKey | null => ([...password].length >= MIN_PASSWORD_LENGTH ? null : 'auth.passwordShort');

/**
 * Scrypt hash of a password as hex.
 * @param password Password. @param saltHex Random salt as hex.
 */
export const hashPassword = async (password: string, saltHex: string): Promise<string> =>
  bytesToHex(await scryptAsync(utf8ToBytes(password.normalize('NFKC')), hexToBytes(saltHex), SCRYPT));

/**
 * True when the password matches the stored hash.
 * @param password Password as typed. @param saltHex Stored salt. @param hashHex Stored hash.
 */
export const verifyPassword = async (password: string, saltHex: string, hashHex: string): Promise<boolean> =>
  (await hashPassword(password, saltHex)) === hashHex;

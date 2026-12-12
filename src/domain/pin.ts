/** @file pin.ts — PIN format check and salted PIN hashing for the app lock (spec P6). */

/**
 * Checks that a PIN has exactly four digits.
 * @param pin Entered PIN.
 */
export const isValidPinFormat = (pin: string): boolean => /^\d{4}$/.test(pin);

/**
 * Hashes a PIN with a salt; the hash function is injected (expo-crypto in the app, a fake in tests).
 * @param pin Entered PIN. @param salt Random salt stored with the hash. @param sha256 Hex SHA-256 function.
 */
export const hashPin = (pin: string, salt: string, sha256: (s: string) => Promise<string>): Promise<string> => sha256(`${salt}:${pin}`);

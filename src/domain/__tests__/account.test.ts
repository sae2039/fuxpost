/** @file account.test.ts — Tests e-mail normalising, password checks and the scrypt password hash of the local account. */
import { normalizeEmail, validatePassword, hashPassword } from '../account';

const SALT = '00112233445566778899aabbccddeeff';
const OTHER_SALT = 'ffeeddccbbaa99887766554433221100';

describe('normalizeEmail', () => {
  it('trims and lower-cases', () => expect(normalizeEmail(' A@B.DE ')).toBe('a@b.de'));
});

describe('validatePassword', () => {
  it('rejects 7 characters', () => expect(validatePassword('1234567')).toBe('auth.passwordShort'));
  it('accepts 8 characters', () => expect(validatePassword('12345678')).toBeNull());
  it('counts spaces and emoji as characters', () => expect(validatePassword('ab cd 🦊 x')).toBeNull());
});

describe('password hash', () => {
  it('is stable for one salt and different for another', async () => {
    const a = await hashPassword('geheim123', SALT);
    expect(await hashPassword('geheim123', SALT)).toBe(a);
    expect(await hashPassword('geheim123', OTHER_SALT)).not.toBe(a);
    expect(a).toMatch(/^[0-9a-f]{64}$/);
  });
  it('handles umlauts, spaces and emoji', async () => {
    expect(await hashPassword('pässwörd 🦊 !', SALT)).toMatch(/^[0-9a-f]{64}$/);
  });
});

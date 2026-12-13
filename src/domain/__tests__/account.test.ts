/** @file account.test.ts — Tests e-mail and password checks and the scrypt password hash of the local account. */
import { validateEmail, normalizeEmail, validatePassword, hashPassword, verifyPassword } from '../account';

const SALT = '00112233445566778899aabbccddeeff';
const OTHER_SALT = 'ffeeddccbbaa99887766554433221100';

describe('validateEmail', () => {
  it('accepts a normal address', () => expect(validateEmail('a@b.de')).toBeNull());
  it('accepts an address with spaces around and capitals', () => expect(validateEmail(' A@B.DE ')).toBeNull());
  it.each(['abc', 'a@b', '', 'a b@c.de', '@b.de'])('rejects %p', (v) => expect(validateEmail(v)).toBe('auth.emailInvalid'));
});

describe('normalizeEmail', () => {
  it('trims and lower-cases', () => expect(normalizeEmail(' A@B.DE ')).toBe('a@b.de'));
});

describe('validatePassword', () => {
  it('rejects 7 characters', () => expect(validatePassword('1234567')).toBe('auth.passwordShort'));
  it('accepts 8 characters', () => expect(validatePassword('12345678')).toBeNull());
  it('counts spaces and emoji as characters', () => expect(validatePassword('ab cd 🦊 x')).toBeNull());
});

describe('password hash', () => {
  it('verifies the right password', async () => {
    const hash = await hashPassword('geheim123', SALT);
    expect(await verifyPassword('geheim123', SALT, hash)).toBe(true);
  });
  it('rejects another password', async () => {
    const hash = await hashPassword('geheim123', SALT);
    expect(await verifyPassword('geheim124', SALT, hash)).toBe(false);
  });
  it('handles umlauts, spaces and emoji', async () => {
    const hash = await hashPassword('pässwörd 🦊 !', SALT);
    expect(await verifyPassword('pässwörd 🦊 !', SALT, hash)).toBe(true);
    expect(await verifyPassword('pässwörd 🦊', SALT, hash)).toBe(false);
  });
  it('is stable for one salt and different for another', async () => {
    const a = await hashPassword('geheim123', SALT);
    expect(await hashPassword('geheim123', SALT)).toBe(a);
    expect(await hashPassword('geheim123', OTHER_SALT)).not.toBe(a);
    expect(a).toMatch(/^[0-9a-f]{64}$/);
  });
});

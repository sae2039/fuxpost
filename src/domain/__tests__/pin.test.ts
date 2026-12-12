/** @file pin.test.ts — Tests for PIN format and salted PIN hashing (spec P6 app lock). */
import { isValidPinFormat, hashPin } from '../pin';

const fakeSha = async (s: string) => `h(${s})`;

describe('pin', () => {
  it('accepts exactly 4 digits', () => {
    expect(isValidPinFormat('1234')).toBe(true);
    expect(isValidPinFormat('12a4')).toBe(false);
    expect(isValidPinFormat('123')).toBe(false);
    expect(isValidPinFormat('12345')).toBe(false);
  });
  it('hashes deterministically with salt', async () => {
    expect(await hashPin('1234', 'salt', fakeSha)).toBe(await hashPin('1234', 'salt', fakeSha));
    expect(await hashPin('1234', 'a', fakeSha)).not.toBe(await hashPin('1234', 'b', fakeSha));
  });
});

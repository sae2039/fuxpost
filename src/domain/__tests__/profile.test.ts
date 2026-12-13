/** @file profile.test.ts — Tests composing, splitting and checking the sender profile. */
import { composeProfile, normalizeProfile, validateProfile, isProfileComplete } from '../profile';
import type { Profile } from '../types';

const FULL: Profile = { firstName: 'Max', lastName: 'Mustermann', street: 'Musterweg 1', zip: '10115', place: 'Berlin', name: '', city: '', email: '', phone: '' };

describe('composeProfile', () => {
  it('builds name and city from the parts', () => {
    const p = composeProfile(FULL);
    expect(p.name).toBe('Max Mustermann');
    expect(p.city).toBe('10115 Berlin');
  });
});

describe('normalizeProfile', () => {
  it('splits an old profile', () => {
    const p = normalizeProfile({ name: 'Max Mustermann', city: '10115 Berlin', street: 'A 1' });
    expect([p.firstName, p.lastName, p.zip, p.place]).toEqual(['Max', 'Mustermann', '10115', 'Berlin']);
    expect(p.name).toBe('Max Mustermann');
    expect(p.city).toBe('10115 Berlin');
  });
  it('puts all but the last word into the first name', () => {
    const p = normalizeProfile({ name: 'Anna Maria Schmidt' });
    expect([p.firstName, p.lastName]).toEqual(['Anna Maria', 'Schmidt']);
  });
  it('keeps a city without postal code as place', () => {
    const p = normalizeProfile({ city: 'Berlin' });
    expect([p.zip, p.place]).toEqual(['', 'Berlin']);
  });
  it('keeps new-style parts untouched', () => {
    const p = normalizeProfile(FULL);
    expect([p.firstName, p.lastName, p.zip, p.place]).toEqual(['Max', 'Mustermann', '10115', 'Berlin']);
  });
  it('turns an empty object into an empty profile', () => {
    expect(normalizeProfile({})).toEqual({ firstName: '', lastName: '', street: '', zip: '', place: '', name: '', city: '', email: '', phone: '' });
  });
});

describe('validateProfile with parts', () => {
  it('checks_only_the_given_fields', () => {
    const r = validateProfile({ ...FULL, firstName: '', zip: '12' }, ['firstName']);
    expect(r.firstName).toBe('profile.required');
    expect(r.zip).toBeNull();
  });
  it('checks_the_postal_code_alone', () => {
    expect(validateProfile({ ...FULL, zip: '1234' }, ['zip']).zip).toBe('profile.zipInvalid');
    expect(validateProfile({ ...FULL, zip: '10115' }, ['zip']).zip).toBeNull();
  });
});

describe('validateProfile', () => {
  it('reports empty required fields', () => {
    const r = validateProfile({ ...FULL, firstName: ' ', street: '' });
    expect(r.firstName).toBe('profile.required');
    expect(r.street).toBe('profile.required');
    expect(r.lastName).toBeNull();
  });
  it.each(['1234', '12a45', '123456'])('rejects postal code %p', (zip) => expect(validateProfile({ ...FULL, zip }).zip).toBe('profile.zipInvalid'));
  it('accepts a complete profile', () => {
    expect(Object.values(validateProfile(FULL)).every((v) => v === null)).toBe(true);
  });
});

describe('isProfileComplete', () => {
  it('is true when complete and false with an empty street', () => {
    expect(isProfileComplete(FULL)).toBe(true);
    expect(isProfileComplete({ ...FULL, street: '' })).toBe(false);
  });
});

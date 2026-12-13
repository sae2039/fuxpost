/** @file profile.ts — The sender profile: first/last name, street, postal code and place; name and city stay as composed lines for DIN 5008 and redaction. */
import type { MessageKey } from '../i18n/translate';
import type { Profile } from './types';

const ZIP_PATTERN = /^\d{5}$/;
const OLD_CITY = /^(\d{5})\s+(.*)$/;

/** Fields the setup and the profile require. */
type Required = 'firstName' | 'lastName' | 'street' | 'zip' | 'place';

/**
 * Builds the composed lines `name` and `city` from the parts.
 * @param p Profile with the parts filled.
 */
export const composeProfile = (p: Profile): Profile => ({
  ...p,
  name: [p.firstName.trim(), p.lastName.trim()].filter(Boolean).join(' '),
  city: [p.zip.trim(), p.place.trim()].filter(Boolean).join(' '),
});

/**
 * Makes any stored profile (old: name + city) a full one; parts that exist are kept.
 * @param raw Stored profile data.
 */
export const normalizeProfile = (raw: Partial<Profile>): Profile => {
  const hasParts = Boolean(raw.firstName || raw.lastName || raw.zip || raw.place);
  let { firstName = '', lastName = '', zip = '', place = '' } = raw;
  if (!hasParts) {
    const words = (raw.name ?? '').trim().split(/\s+/).filter(Boolean);
    lastName = words.length > 1 ? (words[words.length - 1] ?? '') : '';
    firstName = words.length > 1 ? words.slice(0, -1).join(' ') : (words[0] ?? '');
    const m = OLD_CITY.exec((raw.city ?? '').trim());
    zip = m?.[1] ?? '';
    place = m ? (m[2] ?? '') : (raw.city ?? '').trim();
  }
  return composeProfile({ firstName, lastName, street: raw.street ?? '', zip, place, name: '', city: '', email: raw.email ?? '', phone: raw.phone ?? '' });
};

/**
 * Checks the required fields.
 * @param p Profile. @returns Error key per field, null when fine.
 */
export const validateProfile = (p: Profile): Record<Required, MessageKey | null> => {
  const required = (v: string): MessageKey | null => (v.trim() ? null : 'profile.required');
  return {
    firstName: required(p.firstName),
    lastName: required(p.lastName),
    street: required(p.street),
    zip: required(p.zip) ?? (ZIP_PATTERN.test(p.zip.trim()) ? null : 'profile.zipInvalid'),
    place: required(p.place),
  };
};

/**
 * True when all required fields are valid.
 * @param p Profile.
 */
export const isProfileComplete = (p: Profile): boolean => Object.values(validateProfile(p)).every((v) => v === null);

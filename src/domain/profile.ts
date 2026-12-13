/** @file profile.ts — The sender profile: first/last name, street, postal code and place; name and city stay as composed lines for DIN 5008 and redaction. */
import type { MessageKey } from '../i18n/translate';
import type { Profile } from './types';

const ZIP_PATTERN = /^\d{5}$/;
const OLD_CITY = /^(\d{5})\s+(.*)$/;

/** Fields the setup and the profile require. */
export type ProfilePart = 'firstName' | 'lastName' | 'street' | 'zip' | 'place';

const ALL_PARTS: ProfilePart[] = ['firstName', 'lastName', 'street', 'zip', 'place'];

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
 * Splits "Anna Maria Schmidt" into first name ("Anna Maria") and last name ("Schmidt"); one word is a first name.
 * @param name Full name.
 */
const splitName = (name: string): { firstName: string; lastName: string } => {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length < 2) return { firstName: words[0] ?? '', lastName: '' };
  return { firstName: words.slice(0, -1).join(' '), lastName: words[words.length - 1] ?? '' };
};

/**
 * Splits "10115 Berlin" into postal code and place; without a leading postal code everything is the place.
 * @param city Composed line.
 */
const splitCity = (city: string): { zip: string; place: string } => {
  const m = OLD_CITY.exec(city.trim());
  return m ? { zip: m[1] ?? '', place: m[2] ?? '' } : { zip: '', place: city.trim() };
};

/**
 * Makes any stored profile (old: name + city) a full one; parts that exist are kept.
 * @param raw Stored profile data.
 */
export const normalizeProfile = (raw: Partial<Profile>): Profile => {
  const hasParts = Boolean(raw.firstName || raw.lastName || raw.zip || raw.place);
  const parts = hasParts
    ? { firstName: raw.firstName ?? '', lastName: raw.lastName ?? '', zip: raw.zip ?? '', place: raw.place ?? '' }
    : { ...splitName(raw.name ?? ''), ...splitCity(raw.city ?? '') };
  return composeProfile({ ...parts, street: raw.street ?? '', name: '', city: '', email: raw.email ?? '', phone: raw.phone ?? '' });
};

/**
 * Checks the required fields.
 * @param p Profile. @param parts Fields to check (default all); the others come back as null.
 * @returns Error key per field, null when fine.
 */
export const validateProfile = (p: Profile, parts: ProfilePart[] = ALL_PARTS): Record<ProfilePart, MessageKey | null> => {
  const required = (v: string): MessageKey | null => (v.trim() ? null : 'profile.required');
  const all: Record<ProfilePart, MessageKey | null> = {
    firstName: required(p.firstName),
    lastName: required(p.lastName),
    street: required(p.street),
    zip: required(p.zip) ?? (ZIP_PATTERN.test(p.zip.trim()) ? null : 'profile.zipInvalid'),
    place: required(p.place),
  };
  return { firstName: null, lastName: null, street: null, zip: null, place: null, ...Object.fromEntries(parts.map((k) => [k, all[k]])) };
};

/**
 * True when all required fields are valid.
 * @param p Profile.
 */
export const isProfileComplete = (p: Profile): boolean => Object.values(validateProfile(p)).every((v) => v === null);

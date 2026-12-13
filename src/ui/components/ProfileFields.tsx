/** @file ProfileFields.tsx — The five required address fields (first name, last name, street, postal code, place); errors show only when given. */
import React from 'react';
import type { Profile } from '../../domain/types';
import type { ProfilePart } from '../../domain/profile';
import type { MessageKey } from '../../i18n/translate';
import { TextField } from './TextField';
import { useT } from '../i18n';

const FIELDS: { key: ProfilePart; label: MessageKey; props: object }[] = [
  { key: 'firstName', label: 'profile.firstName', props: { autoComplete: 'given-name' } },
  { key: 'lastName', label: 'profile.lastName', props: { autoComplete: 'family-name' } },
  { key: 'street', label: 'profile.street', props: { autoComplete: 'street-address' } },
  { key: 'zip', label: 'profile.zip', props: { keyboardType: 'number-pad', maxLength: 5, autoComplete: 'postal-code' } },
  { key: 'place', label: 'profile.place', props: {} },
];

/**
 * Address fields.
 * @param props form = the profile, onChange = new profile, errors = error key per field (omit to show none), parts = fields to show (default all five).
 */
export const ProfileFields = ({ form, onChange, errors, parts }: { form: Profile; onChange: (p: Profile) => void; errors?: Record<ProfilePart, MessageKey | null>; parts?: ProfilePart[] }) => {
  const t = useT();
  return (
    <>
      {FIELDS.filter((f) => !parts || parts.includes(f.key)).map((f) => {
        const error = errors?.[f.key];
        return <TextField key={f.key} label={t(f.label)} value={form[f.key]} onChangeText={(v) => onChange({ ...form, [f.key]: v })} error={error ? t(error) : null} {...f.props} />;
      })}
    </>
  );
};

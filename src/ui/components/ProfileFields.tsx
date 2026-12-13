/** @file ProfileFields.tsx — The five required address fields (first name, last name, street, postal code, place); errors show only when given. */
import React from 'react';
import { View } from 'react-native';
import type { Profile } from '../../domain/types';
import type { MessageKey } from '../../i18n/translate';
import { TextField } from './TextField';
import { SmallText } from './Screen';
import { useTheme } from '../theme/useTheme';
import { useT } from '../i18n';

type Part = 'firstName' | 'lastName' | 'street' | 'zip' | 'place';

const FIELDS: { key: Part; label: MessageKey; props: object }[] = [
  { key: 'firstName', label: 'profile.firstName', props: { autoComplete: 'given-name' } },
  { key: 'lastName', label: 'profile.lastName', props: { autoComplete: 'family-name' } },
  { key: 'street', label: 'profile.street', props: { autoComplete: 'street-address' } },
  { key: 'zip', label: 'profile.zip', props: { keyboardType: 'number-pad', maxLength: 5, autoComplete: 'postal-code' } },
  { key: 'place', label: 'profile.place', props: {} },
];

/**
 * Address fields.
 * @param props form = the profile, onChange = new profile, errors = error key per field (omit to show none).
 */
export const ProfileFields = ({ form, onChange, errors }: { form: Profile; onChange: (p: Profile) => void; errors?: Record<Part, MessageKey | null> }) => {
  const c = useTheme();
  const t = useT();
  return (
    <>
      {FIELDS.map((f) => (
        <View key={f.key}>
          <TextField label={t(f.label)} value={form[f.key]} onChangeText={(v) => onChange({ ...form, [f.key]: v })} {...f.props} />
          {errors?.[f.key] ? <SmallText color={c.traffic.red.fg}>{t(errors[f.key] as MessageKey)}</SmallText> : null}
        </View>
      ))}
    </>
  );
};

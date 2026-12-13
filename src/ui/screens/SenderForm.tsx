/** @file SenderForm.tsx — "Absender" card of the profile: the address fields plus optional e-mail and phone; saves the composed profile. */
import React, { useEffect, useState } from 'react';
import { useApp } from '../../state/AppContext';
import { composeProfile, normalizeProfile, validateProfile } from '../../domain/profile';
import { Card, SectionTitle, ErrorText } from '../components/Screen';
import { Button } from '../components/Button';
import { TextField } from '../components/TextField';
import { ProfileFields } from '../components/ProfileFields';
import { useT } from '../i18n';

/**
 * Sender data form.
 */
export const SenderForm = () => {
  const t = useT();
  const stored = useApp((s) => s.settings.profile);
  const updateSettings = useApp((s) => s.updateSettings);
  const showToast = useApp((s) => s.showToast);
  const [profile, setProfile] = useState(() => normalizeProfile(stored));
  const [error, setError] = useState<string | null>(null);

  useEffect(() => { setProfile(normalizeProfile(stored)); }, [stored]);

  /** Stores the sender data when the required fields are valid; otherwise shows the first problem. */
  const save = async () => {
    const first = Object.values(validateProfile(profile)).find(Boolean);
    if (first) { setError(t(first)); return; }
    setError(null);
    await updateSettings({ profile: composeProfile({ ...profile, firstName: profile.firstName.trim(), lastName: profile.lastName.trim(), street: profile.street.trim(), zip: profile.zip.trim(), place: profile.place.trim() }) });
    showToast(t('profile.saved'));
  };

  return (
    <>
      <SectionTitle>{t('profile.sender')}</SectionTitle>
      <Card>
        <ProfileFields form={profile} onChange={setProfile} />
        <TextField label={t('profile.email')} value={profile.email} onChangeText={(v) => setProfile({ ...profile, email: v })} keyboardType="email-address" autoCapitalize="none" />
        <TextField label={t('profile.phone')} value={profile.phone} onChangeText={(v) => setProfile({ ...profile, phone: v })} keyboardType="phone-pad" />
        {error ? <ErrorText>{error}</ErrorText> : null}
        <Button label={t('profile.save')} onPress={() => void save()} />
      </Card>
    </>
  );
};

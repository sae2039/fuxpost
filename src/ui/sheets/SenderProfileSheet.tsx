/** @file SenderProfileSheet.tsx — Lazy profiling: asks once for name and address when the first letter is written (spec P1, K8). */
import React, { useState } from 'react';
import { Text, StyleSheet } from 'react-native';
import { useApp } from '../../state/AppContext';
import { BottomSheet } from '../components/BottomSheet';
import { Button } from '../components/Button';
import { BodyText } from '../components/Screen';
import { TextField } from '../components/TextField';
import { useTheme } from '../theme/useTheme';
import { useT } from '../i18n';
import { TYPE } from '../theme/tokens';
import { hasSenderData } from '../draftSource';

/**
 * Sender profile sheet; continues with onDone after saving.
 * @param props onDone runs after the profile is stored.
 */
export const SenderProfileSheet = ({ onDone }: { onDone: () => void }) => {
  const c = useTheme();
  const t = useT();
  const profile = useApp((s) => s.settings.profile);
  const updateSettings = useApp((s) => s.updateSettings);
  const close = useApp((s) => s.closeSheet);
  const [form, setForm] = useState(profile);
  const [error, setError] = useState(false);

  /** Stores the profile and continues. */
  const save = async () => {
    if (!hasSenderData(form)) { setError(true); return; }
    await updateSettings({ profile: { ...form, name: form.name.trim(), street: form.street.trim(), city: form.city.trim() } });
    close();
    onDone();
  };

  return (
    <BottomSheet title={t('senderProfile.title')} fuxi="reply" onClose={close} testID="sheet-sender-profile">
      <BodyText muted>{t('senderProfile.text')}</BodyText>
      <TextField label={t('senderProfile.name')} value={form.name} onChangeText={(v) => setForm({ ...form, name: v })} autoComplete="name" />
      <TextField label={t('profile.street')} value={form.street} onChangeText={(v) => setForm({ ...form, street: v })} autoComplete="street-address" />
      <TextField label={t('profile.city')} value={form.city} onChangeText={(v) => setForm({ ...form, city: v })} autoComplete="postal-address-locality" />
      {error ? <Text style={[styles.error, { color: c.traffic.red.fg }]}>{t('senderProfile.missing')}</Text> : null}
      <Button label={t('senderProfile.saveNext')} onPress={() => void save()} />
    </BottomSheet>
  );
};

const styles = StyleSheet.create({ error: { fontSize: TYPE.small, fontWeight: '700' } });

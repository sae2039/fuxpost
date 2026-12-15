/** @file DeleteAccountFlow.tsx — "Konto löschen": a warning, then confirmation with fingerprint, Face ID or the device lock, then everything is deleted in the cloud and on the phone. */
import React, { useState } from 'react';
import { Text, StyleSheet } from 'react-native';
import { useApp } from '../../state/AppContext';
import { Card, BodyText } from '../components/Screen';
import { Button } from '../components/Button';
import { useTheme } from '../theme/useTheme';
import { TYPE } from '../theme/tokens';
import { useT } from '../i18n';

/**
 * Delete flow; the idle button text is given by the place it is shown in.
 * @param props idleLabel is the text of the first button.
 */
export const DeleteAccountFlow = ({ idleLabel }: { idleLabel: string }) => {
  const c = useTheme();
  const t = useT();
  const deleteAccount = useApp((s) => s.deleteAccount);
  const [warn, setWarn] = useState(false);
  const [error, setError] = useState<string | null>(null);

  /** Starts the deletion after the warning; the store asks for the system confirmation. */
  const start = async () => {
    setError(null);
    const result = await deleteAccount();
    if (result && result !== 'cancelled') setError(result);
    setWarn(false);
  };

  if (!warn) return <Button label={idleLabel} variant="danger" icon="trash" onPress={() => setWarn(true)} />;
  return (
    <Card>
      <Text style={[styles.title, { color: c.traffic.red.fg }]}>{t('delete.title')}</Text>
      <BodyText>{t('delete.warning')}</BodyText>
      {error ? <Text accessibilityLiveRegion="assertive" style={[styles.error, { color: c.traffic.red.fg }]}>{error}</Text> : null}
      <Button label={t('delete.final')} variant="danger" icon="trash" onPress={() => void start()} />
      <Button label={t('common.cancel')} variant="ghost" onPress={() => setWarn(false)} />
    </Card>
  );
};

const styles = StyleSheet.create({
  title: { fontSize: TYPE.title, fontWeight: '800' },
  error: { fontSize: TYPE.body, fontWeight: '700' },
});

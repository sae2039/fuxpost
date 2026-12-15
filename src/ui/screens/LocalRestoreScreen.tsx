/** @file LocalRestoreScreen.tsx — Shown on a fresh install when the app folder still holds a local backup: enter the backup password or the 24 words, and the letters come back. */
import React, { useState } from 'react';
import { View, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useApp } from '../../state/AppContext';
import { BodyText, ErrorText } from '../components/Screen';
import { Button } from '../components/Button';
import { TextField } from '../components/TextField';
import { Fuxi } from '../icons/Fuxi';
import { useTheme } from '../theme/useTheme';
import { useT } from '../i18n';
import { Text } from 'react-native';
import { TYPE } from '../theme/tokens';

/**
 * Local restore page with a way back to the normal sign-in.
 */
export const LocalRestoreScreen = () => {
  const c = useTheme();
  const t = useT();
  const insets = useSafeAreaInsets();
  const restore = useApp((s) => s.restoreFromMirror);
  const skip = useApp((s) => s.skipLocalRestore);
  const [secret, setSecret] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  /** Takes 24 words as recovery words, anything else as the backup password. */
  const submit = async () => {
    setBusy(true);
    const words = secret.trim().split(/\s+/);
    setError(await restore(words.length === 24 ? { words } : { password: secret }));
    setBusy(false);
  };

  return (
    <View testID="screen-local-restore" style={[styles.root, { backgroundColor: c.bg, paddingTop: insets.top + 32, paddingBottom: insets.bottom + 16 }]}>
      <Fuxi mood="hero" size={96} />
      <Text accessibilityRole="header" style={[styles.title, { color: c.text }]}>{t('restore.localTitle')}</Text>
      <BodyText>{t('restore.localHint')}</BodyText>
      <TextField label={t('lock.words')} value={secret} onChangeText={setSecret} autoCapitalize="none" autoCorrect={false} secureTextEntry={false} />
      {error ? <ErrorText>{error}</ErrorText> : null}
      <Button label={t('restore.localButton')} onPress={() => void submit()} disabled={busy || !secret.trim()} />
      <Button label={t('common.cancel')} variant="ghost" onPress={skip} />
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, alignItems: 'center', gap: 16, paddingHorizontal: 24 },
  title: { fontSize: TYPE.title, fontWeight: '800' },
});

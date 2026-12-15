/** @file LockScreen.tsx — App lock: opens only with the system authentication (fingerprint, Face ID or device lock); no PIN keypad (spec P6, S2). */
import React from 'react';
import { Text, View, StyleSheet } from 'react-native';
import { useApp } from '../../state/AppContext';
import { Button } from '../components/Button';
import { Fuxi } from '../icons/Fuxi';
import { useTheme } from '../theme/useTheme';
import { TYPE } from '../theme/tokens';
import { useT } from '../i18n';

/**
 * Lock screen with one button.
 */
export const LockScreen = () => {
  const c = useTheme();
  const t = useT();
  const unlock = useApp((s) => s.unlockWithBiometrics);
  return (
    <View testID="screen-lock" style={[styles.root, { backgroundColor: c.bg }]}>
      <Fuxi mood="guard" size={96} />
      <Text accessibilityRole="header" style={[styles.title, { color: c.text }]}>{t('lock.title')}</Text>
      <Button label={t('lock.unlock')} icon="fingerprint" onPress={() => void unlock()} />
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 24, padding: 24 },
  title: { fontSize: TYPE.title, fontWeight: '800' },
});

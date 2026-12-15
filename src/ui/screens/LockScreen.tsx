/** @file LockScreen.tsx — App lock with 4-digit PIN keypad and biometrics; a wrong PIN never unlocks, five wrong tries wait 30 seconds; "PIN vergessen?" resets with the 24 words (spec P6, S2). */
import React, { useState } from 'react';
import { Pressable, Text, View, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useApp } from '../../state/AppContext';
import { Button } from '../components/Button';
import { PinPad } from '../components/PinPad';
import { ForgotPinForm } from '../components/ForgotPinForm';
import { Fuxi } from '../icons/Fuxi';
import { useTheme } from '../theme/useTheme';
import { TYPE } from '../theme/tokens';
import { useT } from '../i18n';

/**
 * Lock screen; unlocks only with the stored PIN or a successful biometric check.
 */
export const LockScreen = () => {
  const c = useTheme();
  const t = useT();
  const insets = useSafeAreaInsets();
  const hasPin = useApp((s) => Boolean(s.settings.pinHash) || s.hasLockKeys);
  const biometrics = useApp((s) => s.biometricsAvailable);
  const unlockWithPin = useApp((s) => s.unlockWithPin);
  const unlockWithBiometrics = useApp((s) => s.unlockWithBiometrics);
  const lockSeconds = useApp((s) => s.lockSeconds);
  const resetPinWith = useApp((s) => s.resetPinWith);
  const [forgot, setForgot] = useState(false);
  const [error, setError] = useState<string | null>(null);

  /** Checks a PIN; answers with the error text (wrong PIN or the wait after too many tries). */
  const submit = async (pin: string): Promise<string | null> => {
    if (await unlockWithPin(pin)) return null;
    const wait = await lockSeconds();
    return wait > 0 ? t('lock.locked', { s: wait }) : t('lock.wrongPin');
  };

  /** Starts Face ID / fingerprint. */
  const bio = async () => {
    setError((await unlockWithBiometrics()) ? null : t('lock.cancelled'));
  };

  return (
    <View testID="screen-lock" style={[styles.root, { backgroundColor: c.bg, paddingTop: insets.top + 32, paddingBottom: insets.bottom + 16 }]}>
      <Fuxi mood="guard" size={72} />
      <Text accessibilityRole="header" style={[styles.title, { color: c.text }]}>{forgot ? t('lock.forgotTitle') : t('lock.title')}</Text>
      {forgot ? <ForgotPinForm onSubmit={resetPinWith} onBack={() => setForgot(false)} /> : hasPin ? <PinPad onSubmit={submit} /> : error ? <Text style={[styles.error, { color: c.traffic.red.fg }]}>{error}</Text> : null}
      {!forgot && biometrics ? <Button label={t('lock.biometrics')} variant="secondary" icon="fingerprint" onPress={() => void bio()} /> : null}
      {!forgot && hasPin ? (
        <Pressable accessibilityRole="button" onPress={() => setForgot(true)} style={styles.link}>
          <Text style={[styles.linkText, { color: c.accent }]}>{t('lock.forgotPin')}</Text>
        </Pressable>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, alignItems: 'center', gap: 16, paddingHorizontal: 24 },
  title: { fontSize: TYPE.title, fontWeight: '800' },
  error: { fontSize: TYPE.body, fontWeight: '700', minHeight: 22 },
  link: { minHeight: 44, justifyContent: 'center' },
  linkText: { fontSize: TYPE.body, fontWeight: '700' },
});

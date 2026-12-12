/** @file LockScreen.tsx — App lock with 4-digit PIN keypad and biometrics; a wrong PIN never unlocks (spec P6, S2). */
import React, { useState } from 'react';
import { Pressable, Text, View, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useApp } from '../../state/AppContext';
import { Button } from '../components/Button';
import { Icon } from '../icons/Icon';
import { Fuxi } from '../icons/Fuxi';
import { useTheme } from '../theme/useTheme';
import { TYPE } from '../theme/tokens';
import { useT } from '../i18n';

const PIN_LENGTH = 4;
const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'del'];

/**
 * Lock screen; unlocks only with the stored PIN or a successful biometric check.
 */
export const LockScreen = () => {
  const c = useTheme();
  const t = useT();
  const insets = useSafeAreaInsets();
  const hasPin = useApp((s) => Boolean(s.settings.pinHash));
  const biometrics = useApp((s) => s.biometricsAvailable);
  const unlockWithPin = useApp((s) => s.unlockWithPin);
  const unlockWithBiometrics = useApp((s) => s.unlockWithBiometrics);
  const [pin, setPin] = useState('');
  const [error, setError] = useState<string | null>(null);

  /** Adds a digit; checks the PIN when four digits are entered. */
  const press = async (key: string) => {
    if (key === 'del') { setPin(pin.slice(0, -1)); return; }
    const next = pin + key;
    setError(null);
    if (next.length < PIN_LENGTH) { setPin(next); return; }
    setPin('');
    if (!(await unlockWithPin(next))) setError(t('lock.wrongPin'));
  };

  /** Starts Face ID / fingerprint. */
  const bio = async () => {
    if (!(await unlockWithBiometrics())) setError(t('lock.cancelled'));
  };

  return (
    <View testID="screen-lock" style={[styles.root, { backgroundColor: c.bg, paddingTop: insets.top + 32, paddingBottom: insets.bottom + 16 }]}>
      <Fuxi mood="guard" size={72} />
      <Text accessibilityRole="header" style={[styles.title, { color: c.text }]}>{t('lock.title')}</Text>
      {hasPin ? (
        <>
          <View style={styles.dots} accessibilityLabel={t('lock.digits', { n: pin.length })}>
            {Array.from({ length: PIN_LENGTH }, (_, i) => (
              <View key={i} style={[styles.dot, { borderColor: c.text, backgroundColor: i < pin.length ? c.text : 'transparent' }]} />
            ))}
          </View>
          {error ? <Text accessibilityLiveRegion="assertive" style={[styles.error, { color: c.traffic.red.fg }]}>{error}</Text> : <Text style={styles.error}> </Text>}
          <View style={styles.pad}>
            {KEYS.map((k, i) => (k === '' ? <View key={i} style={styles.key} /> : (
              <Pressable key={i} onPress={() => void press(k)} accessibilityRole="button" accessibilityLabel={k === 'del' ? t('lock.delete') : t('lock.digit', { n: k })} style={[styles.key, { backgroundColor: c.card }]}>
                {k === 'del' ? <Icon name="back" color={c.text} /> : <Text style={[styles.keyText, { color: c.text }]}>{k}</Text>}
              </Pressable>
            )))}
          </View>
        </>
      ) : error ? <Text style={[styles.error, { color: c.traffic.red.fg }]}>{error}</Text> : null}
      {biometrics ? <Button label={t('lock.biometrics')} variant="secondary" icon="fingerprint" onPress={() => void bio()} /> : null}
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, alignItems: 'center', gap: 16, paddingHorizontal: 24 },
  title: { fontSize: TYPE.title, fontWeight: '800' },
  dots: { flexDirection: 'row', gap: 16 },
  dot: { width: 16, height: 16, borderRadius: 8, borderWidth: 2 },
  error: { fontSize: TYPE.body, fontWeight: '700', minHeight: 22 },
  pad: { flexDirection: 'row', flexWrap: 'wrap', width: 270, gap: 15, justifyContent: 'center' },
  key: { width: 76, height: 64, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  keyText: { fontSize: 26, fontWeight: '700' },
});

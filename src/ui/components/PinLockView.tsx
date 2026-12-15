/** @file PinLockView.tsx — The lock page body shared by the lock screen and the start lock: keypad, wrong-PIN and wait messages, biometrics button and "PIN vergessen?" with the recovery form. */
import React, { useState } from 'react';
import { Pressable, Text, View, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button } from './Button';
import { PinPad } from './PinPad';
import { ForgotPinForm } from './ForgotPinForm';
import { Fuxi } from '../icons/Fuxi';
import { useTheme } from '../theme/useTheme';
import { TYPE } from '../theme/tokens';
import { useT } from '../i18n';

/** What the page needs from its owner. */
type PinLockViewProps = {
  testID: string;
  /** False when only biometrics can unlock (no PIN keypad). */
  hasPin: boolean;
  /** Checks a PIN; true opens. */
  check: (pin: string) => Promise<boolean>;
  /** Seconds the keypad is still locked after too many wrong tries. */
  waitSeconds: () => Promise<number>;
  /** Sets a new PIN from the 24 words (or backup password); returns an error text or null. */
  reset: (secret: string, newPin: string) => Promise<string | null>;
  /** Fingerprint or Face ID; null hides the button. */
  biometrics: (() => Promise<boolean>) | null;
};

/**
 * Lock page.
 * @param props See PinLockViewProps.
 */
export const PinLockView = ({ testID, hasPin, check, waitSeconds, reset, biometrics }: PinLockViewProps) => {
  const c = useTheme();
  const t = useT();
  const insets = useSafeAreaInsets();
  const [forgot, setForgot] = useState(false);
  const [error, setError] = useState<string | null>(null);

  /** Checks a PIN; answers with the error text (wrong PIN or the wait after too many tries). */
  const submit = async (pin: string): Promise<string | null> => {
    if (await check(pin)) return null;
    const wait = await waitSeconds();
    return wait > 0 ? t('lock.locked', { s: wait }) : t('lock.wrongPin');
  };

  /** Starts Face ID / fingerprint. */
  const bio = async () => {
    setError((await biometrics?.()) ? null : t('lock.cancelled'));
  };

  return (
    <View testID={testID} style={[styles.root, { backgroundColor: c.bg, paddingTop: insets.top + 32, paddingBottom: insets.bottom + 16 }]}>
      <Fuxi mood="guard" size={72} />
      <Text accessibilityRole="header" style={[styles.title, { color: c.text }]}>{forgot ? t('lock.forgotTitle') : t('lock.title')}</Text>
      {forgot ? <ForgotPinForm onSubmit={reset} onBack={() => setForgot(false)} /> : <Keypad hasPin={hasPin} onSubmit={submit} />}
      {error ? <Text style={[styles.error, { color: c.traffic.red.fg }]}>{error}</Text> : null}
      {forgot ? null : <LockActions biometrics={biometrics ? bio : null} onForgot={() => setForgot(true)} showForgot={hasPin} />}
    </View>
  );
};

/**
 * The keypad, or nothing when only biometrics unlock.
 * @param props hasPin and the submit handler.
 */
const Keypad = ({ hasPin, onSubmit }: { hasPin: boolean; onSubmit: (pin: string) => Promise<string | null> }) =>
  hasPin ? <PinPad onSubmit={onSubmit} /> : null;

/**
 * Biometrics button and the "PIN vergessen?" link.
 * @param props The two actions and whether the link shows.
 */
const LockActions = ({ biometrics, onForgot, showForgot }: { biometrics: (() => void) | null; onForgot: () => void; showForgot: boolean }) => {
  const c = useTheme();
  const t = useT();
  return (
    <>
      {biometrics ? <Button label={t('lock.biometrics')} variant="secondary" icon="fingerprint" onPress={() => void biometrics()} /> : null}
      {showForgot ? (
        <Pressable accessibilityRole="button" onPress={onForgot} style={styles.link}>
          <Text style={[styles.linkText, { color: c.accent }]}>{t('lock.forgotPin')}</Text>
        </Pressable>
      ) : null}
    </>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, alignItems: 'center', gap: 16, paddingHorizontal: 24 },
  title: { fontSize: TYPE.title, fontWeight: '800' },
  error: { fontSize: TYPE.body, fontWeight: '700', minHeight: 22 },
  link: { minHeight: 44, justifyContent: 'center' },
  linkText: { fontSize: TYPE.body, fontWeight: '700' },
});

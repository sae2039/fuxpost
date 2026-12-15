/** @file StartLock.tsx — The lock before the database is open: first PIN with recovery key, unlock with PIN or biometrics, "PIN vergessen?" with the 24 words. */
import React, { useState } from 'react';
import { Pressable, Text, View, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { remainingLockSeconds, resetPin, setupLock, unlockWithPin, type LockDeps } from '../../services/keyService';
import { isValidPinFormat } from '../../domain/pin';
import { UserError } from '../../domain/userError';
import { Button } from '../components/Button';
import { PinPad } from '../components/PinPad';
import { ForgotPinForm } from '../components/ForgotPinForm';
import { TextField } from '../components/TextField';
import { BodyText, ErrorText } from '../components/Screen';
import { RecoveryKeyScreen } from './RecoveryKeyScreen';
import { Fuxi } from '../icons/Fuxi';
import { useTheme } from '../theme/useTheme';
import { TYPE } from '../theme/tokens';
import { useT } from '../i18n';

/** Where the app gets the data key K from before anything else is open. */
export type StartLockProps = {
  deps: LockDeps;
  /** Key of an app version without the PIN lock, or null on a first install. */
  legacyKey: Uint8Array | null;
  /** True when the wrapped keys exist (ask for the PIN), false on a first install (create one). */
  hasKeys: boolean;
  /** Fingerprint or Face ID: returns the data key or null. */
  biometricKey: (() => Promise<Uint8Array | null>) | null;
  /** Called with the data key once the owner is proven (and, after a new PIN, the recovery words were saved). */
  onOpen: (dataKey: Uint8Array) => void;
};

/**
 * First PIN: enter twice, then show the recovery key.
 * @param props deps, an optional existing key and what to do with the finished key.
 */
const CreatePin = ({ deps, legacyKey, onOpen }: Pick<StartLockProps, 'deps' | 'legacyKey' | 'onOpen'>) => {
  const c = useTheme();
  const t = useT();
  const insets = useSafeAreaInsets();
  const [pin, setPin] = useState('');
  const [repeat, setRepeat] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [made, setMade] = useState<{ dataKey: Uint8Array; words: string[] } | null>(null);

  /** Checks both inputs and creates the keys. */
  const save = async () => {
    if (!isValidPinFormat(pin)) { setError(t('profile.pinFormat')); return; }
    if (pin !== repeat) { setError(t('profile.pinMismatch')); return; }
    const setup = await setupLock(deps, pin, legacyKey ?? undefined);
    setMade({ dataKey: setup.dataKey, words: setup.recoveryWords });
  };

  if (made) return <RecoveryKeyScreen words={made.words} onDone={() => onOpen(made.dataKey)} />;
  return (
    <View testID="screen-first-pin" style={[styles.root, { backgroundColor: c.bg, paddingTop: insets.top + 32, paddingBottom: insets.bottom + 16 }]}>
      <Fuxi mood="guard" size={72} />
      <Text accessibilityRole="header" style={[styles.title, { color: c.text }]}>{t('profile.newPin')}</Text>
      <BodyText>{t('profile.lockHint')}</BodyText>
      <TextField label={t('profile.newPin')} value={pin} onChangeText={setPin} keyboardType="number-pad" secureTextEntry maxLength={4} />
      <TextField label={t('profile.repeatPin')} value={repeat} onChangeText={setRepeat} keyboardType="number-pad" secureTextEntry maxLength={4} />
      {error ? <ErrorText>{error}</ErrorText> : null}
      <Button label={t('profile.savePin')} onPress={() => void save()} />
    </View>
  );
};

/**
 * Start lock: creates the PIN on a first install, otherwise asks for it.
 * @param props See StartLockProps.
 */
export const StartLock = (props: StartLockProps) => {
  const { deps, hasKeys, biometricKey, onOpen } = props;
  const c = useTheme();
  const t = useT();
  const insets = useSafeAreaInsets();
  const [forgot, setForgot] = useState(false);
  const [resetDone, setResetDone] = useState<{ dataKey: Uint8Array; words: string[] } | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!hasKeys) return <CreatePin deps={deps} legacyKey={props.legacyKey} onOpen={onOpen} />;
  if (resetDone) return <RecoveryKeyScreen words={resetDone.words} onDone={() => onOpen(resetDone.dataKey)} />;

  /** Checks the PIN; answers with the error text (wrong PIN or the wait after too many tries). */
  const submit = async (pin: string): Promise<string | null> => {
    const key = await unlockWithPin(deps, pin);
    if (key) { onOpen(key); return null; }
    const wait = await remainingLockSeconds(deps);
    return wait > 0 ? t('lock.locked', { s: wait }) : t('lock.wrongPin');
  };

  /** Resets the PIN with the 24 words. */
  const reset = async (secret: string, newPin: string): Promise<string | null> => {
    const words = secret.trim().split(/\s+/);
    if (!isValidPinFormat(newPin)) return t('profile.pinFormat');
    try {
      const setup = await resetPin(deps, { words }, newPin);
      setResetDone({ dataKey: setup.dataKey, words: setup.recoveryWords });
      return null;
    } catch (e) {
      return e instanceof UserError ? e.message : t('lock.wrongSecret');
    }
  };

  /** Starts fingerprint or Face ID. */
  const bio = async () => {
    const key = await biometricKey?.();
    if (key) onOpen(key); else setError(t('lock.cancelled'));
  };

  return (
    <View testID="screen-start-lock" style={[styles.root, { backgroundColor: c.bg, paddingTop: insets.top + 32, paddingBottom: insets.bottom + 16 }]}>
      <Fuxi mood="guard" size={72} />
      <Text accessibilityRole="header" style={[styles.title, { color: c.text }]}>{forgot ? t('lock.forgotTitle') : t('lock.title')}</Text>
      {forgot ? <ForgotPinForm onSubmit={reset} onBack={() => setForgot(false)} /> : <PinPad onSubmit={submit} />}
      {error ? <Text style={[styles.error, { color: c.traffic.red.fg }]}>{error}</Text> : null}
      {!forgot && biometricKey ? <Button label={t('lock.biometrics')} variant="secondary" icon="fingerprint" onPress={() => void bio()} /> : null}
      {!forgot ? (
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
  error: { fontSize: TYPE.body, fontWeight: '700' },
  link: { minHeight: 44, justifyContent: 'center' },
  linkText: { fontSize: TYPE.body, fontWeight: '700' },
});

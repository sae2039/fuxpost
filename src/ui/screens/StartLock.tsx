/** @file StartLock.tsx — The lock before the database is open: first PIN with recovery key, unlock with PIN or biometrics, "PIN vergessen?" with the 24 words. */
import React, { useState } from 'react';
import { Text, View, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { remainingLockSeconds, resetPin, setupLock, unlockWithPin, type LockDeps } from '../../services/keyService';
import { isValidPinFormat } from '../../domain/pin';
import { UserError } from '../../domain/userError';
import { Button } from '../components/Button';
import { PinLockView } from '../components/PinLockView';
import { TextField } from '../components/TextField';
import { BodyText, ErrorText } from '../components/Screen';
import { RecoveryKeyScreen } from './RecoveryKeyScreen';
import { Fuxi } from '../icons/Fuxi';
import { useTheme } from '../theme/useTheme';
import { TYPE } from '../theme/tokens';
import { useT } from '../i18n';

/** Where the app gets the data key K from before anything else is open. */
type StartLockProps = {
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
  const t = useT();
  const [resetDone, setResetDone] = useState<{ dataKey: Uint8Array; words: string[] } | null>(null);

  if (!hasKeys) return <CreatePin deps={deps} legacyKey={props.legacyKey} onOpen={onOpen} />;
  if (resetDone) return <RecoveryKeyScreen words={resetDone.words} onDone={() => onOpen(resetDone.dataKey)} />;

  /** Opens with the PIN. */
  const check = async (pin: string): Promise<boolean> => {
    const key = await unlockWithPin(deps, pin);
    if (key) onOpen(key);
    return key !== null;
  };

  /** Resets the PIN with the 24 words. */
  const reset = async (secret: string, newPin: string): Promise<string | null> => {
    if (!isValidPinFormat(newPin)) return t('profile.pinFormat');
    try {
      const setup = await resetPin(deps, { words: secret.trim().split(/\s+/) }, newPin);
      setResetDone({ dataKey: setup.dataKey, words: setup.recoveryWords });
      return null;
    } catch (e) {
      return e instanceof UserError ? e.message : t('lock.wrongSecret');
    }
  };

  /** Fingerprint or Face ID. */
  const bio = async (): Promise<boolean> => {
    const key = await biometricKey?.();
    if (key) onOpen(key);
    return Boolean(key);
  };

  return <PinLockView testID="screen-start-lock" hasPin check={check} waitSeconds={() => remainingLockSeconds(deps)} reset={reset} biometrics={biometricKey ? bio : null} />;
};

const styles = StyleSheet.create({
  root: { flex: 1, alignItems: 'center', gap: 16, paddingHorizontal: 24 },
  title: { fontSize: TYPE.title, fontWeight: '800' },
});

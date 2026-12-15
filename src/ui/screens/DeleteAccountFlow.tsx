/** @file DeleteAccountFlow.tsx — "Konto löschen": a warning, then confirmation with fingerprint, Face ID or PIN, then everything is deleted in the cloud and on the phone. */
import React, { useRef, useState } from 'react';
import { Text, StyleSheet } from 'react-native';
import { useApp, useDeps } from '../../state/AppContext';
import { Card, BodyText } from '../components/Screen';
import { Button } from '../components/Button';
import { TextField } from '../components/TextField';
import { useTheme } from '../theme/useTheme';
import { TYPE } from '../theme/tokens';
import { useT } from '../i18n';

type Step = 'idle' | 'warn' | 'pin';

/**
 * Delete flow; the idle button text is given by the place it is shown in.
 * @param props idleLabel is the text of the first button.
 */
export const DeleteAccountFlow = ({ idleLabel }: { idleLabel: string }) => {
  const c = useTheme();
  const t = useT();
  const deps = useDeps();
  const biometricsAvailable = useApp((s) => s.biometricsAvailable);
  const deleteAccount = useApp((s) => s.deleteAccount);
  const verifyPin = useApp((s) => s.verifyPin);
  const [step, setStep] = useState<Step>('idle');
  const [pin, setPin] = useState('');
  const [error, setError] = useState<string | null>(null);
  const pinAnswer = useRef<((ok: boolean) => void) | null>(null);

  /** Shows the PIN field and waits for the answer. */
  const askPin = () => new Promise<boolean>((resolve) => { pinAnswer.current = resolve; setStep('pin'); });

  /** Fingerprint or Face ID first, then the PIN; a phone with neither only needs the tap. */
  const confirmOwner = async (): Promise<boolean> => {
    if (biometricsAvailable && (await deps.biometrics.authenticate())) return true;
    if (await deps.dataKeyStore.get()) return askPin();
    return !biometricsAvailable;
  };

  /** Starts the deletion after the warning. */
  const start = async () => {
    setError(null);
    const result = await deleteAccount(confirmOwner);
    if (result && result !== 'cancelled') setError(result);
    setStep('idle');
  };

  /** Checks the typed PIN and hands the answer to the waiting deletion. */
  const submitPin = async () => {
    const ok = await verifyPin(pin);
    setPin('');
    if (ok) { pinAnswer.current?.(true); pinAnswer.current = null; }
  };

  /** Cancels whatever step is open. */
  const cancel = () => {
    pinAnswer.current?.(false);
    pinAnswer.current = null;
    setPin('');
    setStep('idle');
  };

  if (step === 'idle') return <Button label={idleLabel} variant="danger" icon="trash" onPress={() => setStep('warn')} />;
  return (
    <Card>
      <Text style={[styles.title, { color: c.traffic.red.fg }]}>{t('delete.title')}</Text>
      <BodyText>{t('delete.warning')}</BodyText>
      {error ? <Text accessibilityLiveRegion="assertive" style={[styles.error, { color: c.traffic.red.fg }]}>{error}</Text> : null}
      {step === 'pin' ? (
        <>
          <TextField label={t('delete.pin')} value={pin} onChangeText={setPin} keyboardType="number-pad" secureTextEntry maxLength={4} />
          <Button label={t('delete.pinOk')} variant="danger" onPress={() => void submitPin()} />
        </>
      ) : (
        <Button label={t('delete.final')} variant="danger" icon="trash" onPress={() => void start()} />
      )}
      <Button label={t('common.cancel')} variant="ghost" onPress={cancel} />
    </Card>
  );
};

const styles = StyleSheet.create({
  title: { fontSize: TYPE.title, fontWeight: '800' },
  error: { fontSize: TYPE.body, fontWeight: '700' },
});

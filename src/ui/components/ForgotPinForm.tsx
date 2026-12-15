/** @file ForgotPinForm.tsx — "PIN zurücksetzen": the 24 recovery words (or the backup password) and a new PIN. */
import React, { useState } from 'react';
import { View, StyleSheet } from 'react-native';
import { BodyText, ErrorText } from './Screen';
import { Button } from './Button';
import { TextField } from './TextField';
import { useT } from '../i18n';

/**
 * Form for a forgotten PIN.
 * @param props onSubmit gets the secret and the new PIN and returns an error text or null; onBack returns to the keypad.
 */
export const ForgotPinForm = ({ onSubmit, onBack }: { onSubmit: (secret: string, newPin: string) => Promise<string | null>; onBack: () => void }) => {
  const t = useT();
  const [secret, setSecret] = useState('');
  const [pin, setPin] = useState('');
  const [error, setError] = useState<string | null>(null);

  /** Sends the form and shows the answer. */
  const submit = async () => { setError(await onSubmit(secret, pin)); };

  return (
    <View style={styles.form}>
      <BodyText>{t('lock.forgotHint')}</BodyText>
      <TextField label={t('lock.words')} value={secret} onChangeText={setSecret} autoCapitalize="none" autoCorrect={false} multiline />
      <TextField label={t('lock.newPin')} value={pin} onChangeText={setPin} keyboardType="number-pad" secureTextEntry maxLength={4} />
      {error ? <ErrorText>{error}</ErrorText> : null}
      <Button label={t('lock.reset')} onPress={() => void submit()} />
      <Button label={t('common.cancel')} variant="ghost" onPress={onBack} />
    </View>
  );
};

const styles = StyleSheet.create({ form: { width: '100%', gap: 12 } });

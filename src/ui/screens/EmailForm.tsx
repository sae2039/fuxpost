/** @file EmailForm.tsx — Card with e-mail and password for signing in or registering. */
import React, { useState } from 'react';
import { useApp } from '../../state/AppContext';
import { Card, ErrorText } from '../components/Screen';
import { Button } from '../components/Button';
import { TextField } from '../components/TextField';
import { PasswordFields } from '../components/PasswordFields';
import { useT } from '../i18n';

/**
 * E-mail sign-in or registration.
 * @param props registering = registration mode, onSwitch = toggles the mode, busy = another action runs, setBusy = reports own busy state.
 */
export const EmailForm = ({ registering, onSwitch, busy, setBusy }: { registering: boolean; onSwitch: () => void; busy: boolean; setBusy: (b: boolean) => void }) => {
  const t = useT();
  const registerAccount = useApp((s) => s.registerAccount);
  const signInWithEmail = useApp((s) => s.signInWithEmail);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [repeat, setRepeat] = useState('');
  const [error, setError] = useState<string | null>(null);

  /** Signs in or registers. */
  const submit = async () => {
    setError(null);
    if (registering && password !== repeat) { setError(t('auth.mismatch')); return; }
    setBusy(true);
    setError(registering ? await registerAccount(email, password) : await signInWithEmail(email, password));
    setBusy(false);
  };

  return (
    <Card>
      <TextField label={t('auth.email')} value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" autoCorrect={false} autoComplete="email" />
      {registering
        ? <PasswordFields password={password} repeat={repeat} onPassword={setPassword} onRepeat={setRepeat} label={t('auth.password')} repeatLabel={t('auth.passwordRepeat')} />
        : <TextField label={t('auth.password')} value={password} onChangeText={setPassword} secureTextEntry autoCapitalize="none" autoCorrect={false} />}
      {error ? <ErrorText>{error}</ErrorText> : null}
      <Button label={busy ? t('auth.busy') : registering ? t('auth.register') : t('auth.signIn')} disabled={busy || !email || !password} onPress={() => void submit()} />
      <Button label={registering ? t('auth.toSignIn') : t('auth.toRegister')} variant="ghost" onPress={() => { setPassword(''); setRepeat(''); setError(null); onSwitch(); }} />
    </Card>
  );
};

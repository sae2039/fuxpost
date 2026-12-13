/** @file AuthScreen.tsx — First screen after install or sign-out: sign in or register with e-mail and password, sign in with Google, or restore a backup on a new phone; language choice is right here. */
import React, { useState } from 'react';
import { Text, View, StyleSheet } from 'react-native';
import { useApp } from '../../state/AppContext';
import { Screen, Card, BodyText, SectionTitle, ErrorText } from '../components/Screen';
import { LanguagePicker } from '../components/LanguagePicker';
import { Button } from '../components/Button';
import { TextField } from '../components/TextField';
import { Fuxi } from '../icons/Fuxi';
import { useTheme } from '../theme/useTheme';
import { TYPE } from '../theme/tokens';
import { useT } from '../i18n';
import { RestoreFromCloud, type RestoreKind } from './RestoreFromCloud';

type Mode = 'signIn' | 'register' | 'googlePassword' | 'restore';

/**
 * Sign-in, registration, Google sign-in and restore entry.
 */
export const AuthScreen = () => {
  const c = useTheme();
  const t = useT();
  const registerAccount = useApp((s) => s.registerAccount);
  const signInWithEmail = useApp((s) => s.signInWithEmail);
  const signInWithGoogle = useApp((s) => s.signInWithGoogle);
  const finishGoogleSignUp = useApp((s) => s.finishGoogleSignUp);
  const [mode, setMode] = useState<Mode>('signIn');
  const [restoreFrom, setRestoreFrom] = useState<{ kind: RestoreKind; hint?: string }>({ kind: 'google' });
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [repeat, setRepeat] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  /**
   * Switches the form and clears the messages.
   * @param next New mode.
   */
  const go = (next: Mode) => { setMode(next); setError(null); setPassword(''); setRepeat(''); };

  /** Signs in or registers with e-mail and password. */
  const submitEmail = async () => {
    setError(null);
    if (mode === 'register' && password !== repeat) { setError(t('auth.mismatch')); return; }
    setBusy(true);
    setError(mode === 'register' ? await registerAccount(email, password) : await signInWithEmail(email, password));
    setBusy(false);
  };

  /** Google sign-in; a new account sets a backup password, an existing backup is restored. */
  const submitGoogle = async () => {
    setError(null);
    setBusy(true);
    const outcome = await signInWithGoogle();
    setBusy(false);
    if (outcome.result === 'needsPassword') go('googlePassword');
    else if (outcome.result === 'needsRestore') { setRestoreFrom({ kind: 'google', hint: t('auth.restoreFound') }); go('restore'); }
    else if (outcome.result === 'error') setError(outcome.error ?? null);
  };

  /** Sets the first backup password after the Google sign-in. */
  const submitGooglePassword = async () => {
    setError(null);
    if (password !== repeat) { setError(t('auth.mismatch')); return; }
    setBusy(true);
    setError(await finishGoogleSignUp(password));
    setBusy(false);
  };

  if (mode === 'restore') return <RestoreFromCloud initial={restoreFrom.kind} hint={restoreFrom.hint} onBack={() => go('signIn')} />;

  if (mode === 'googlePassword') {
    return (
      <Screen testID="screen-auth" title={t('auth.googlePasswordTitle')} onBack={() => go('signIn')}>
        <BodyText muted>{t('auth.googlePasswordText')}</BodyText>
        <TextField label={t('backup.password')} value={password} onChangeText={setPassword} secureTextEntry autoCapitalize="none" autoCorrect={false} />
        <TextField label={t('backup.passwordRepeat')} value={repeat} onChangeText={setRepeat} secureTextEntry autoCapitalize="none" autoCorrect={false} />
        {error ? <ErrorText>{error}</ErrorText> : null}
        <Button label={busy ? t('auth.busy') : t('common.next')} disabled={busy || !password} onPress={() => void submitGooglePassword()} />
      </Screen>
    );
  }

  const registering = mode === 'register';
  return (
    <Screen testID="screen-auth">
      <View style={styles.hero}><Fuxi mood="hero" size={160} /></View>
      <Card>
        <SectionTitle>{t('onboarding.languageTitle')}</SectionTitle>
        <LanguagePicker />
      </Card>
      <Text accessibilityRole="header" style={[styles.title, { color: c.text }]}>{t('onboarding.title')}</Text>
      <BodyText muted>{t('onboarding.intro')}</BodyText>
      <Card>
        <TextField label={t('auth.email')} value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" autoCorrect={false} autoComplete="email" />
        <TextField label={t('auth.password')} value={password} onChangeText={setPassword} secureTextEntry autoCapitalize="none" autoCorrect={false} />
        {registering ? <TextField label={t('auth.passwordRepeat')} value={repeat} onChangeText={setRepeat} secureTextEntry autoCapitalize="none" autoCorrect={false} /> : null}
        {error ? <ErrorText>{error}</ErrorText> : null}
        <Button label={busy ? t('auth.busy') : registering ? t('auth.register') : t('auth.signIn')} disabled={busy || !email || !password} onPress={() => void submitEmail()} />
        <Button label={registering ? t('auth.toSignIn') : t('auth.toRegister')} variant="ghost" onPress={() => go(registering ? 'signIn' : 'register')} />
      </Card>
      <Button label={t('auth.google')} variant="secondary" icon="cloud" disabled={busy} onPress={() => void submitGoogle()} />
      <Button label={t('onboarding.restore')} variant="ghost" icon="download" onPress={() => { setRestoreFrom({ kind: 'google' }); go('restore'); }} />
    </Screen>
  );
};

const styles = StyleSheet.create({
  hero: { alignItems: 'center', marginTop: 24 },
  title: { fontSize: TYPE.title, fontWeight: '800', lineHeight: 34 },
});

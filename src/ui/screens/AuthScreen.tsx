/** @file AuthScreen.tsx — First screen after install or sign-out: sign in or register with e-mail and password, sign in with Google, or restore a backup on a new phone; language choice is right here. */
import React, { useState } from 'react';
import { Text, View, StyleSheet } from 'react-native';
import { useApp } from '../../state/AppContext';
import { Screen, Card, BodyText, SectionTitle, ErrorText } from '../components/Screen';
import { LanguagePicker } from '../components/LanguagePicker';
import { Button } from '../components/Button';
import { Fuxi } from '../icons/Fuxi';
import { useTheme } from '../theme/useTheme';
import { TYPE } from '../theme/tokens';
import { useT } from '../i18n';
import { RestoreFromCloud, type RestoreKind } from './RestoreFromCloud';
import { EmailForm } from './EmailForm';
import { GooglePasswordForm } from './GooglePasswordForm';

type Mode = 'signIn' | 'register' | 'googlePassword' | 'restore';

/**
 * Sign-in, registration, Google sign-in and restore entry.
 */
export const AuthScreen = () => {
  const c = useTheme();
  const t = useT();
  const signInWithGoogle = useApp((s) => s.signInWithGoogle);
  const [mode, setMode] = useState<Mode>('signIn');
  const [restoreFrom, setRestoreFrom] = useState<{ kind: RestoreKind; hint?: string }>({ kind: 'google' });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  /**
   * Switches the page and clears the message.
   * @param next New mode.
   */
  const go = (next: Mode) => { setMode(next); setError(null); };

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

  if (mode === 'restore') return <RestoreFromCloud initial={restoreFrom.kind} hint={restoreFrom.hint} onBack={() => go('signIn')} />;
  if (mode === 'googlePassword') return <GooglePasswordForm onBack={() => go('signIn')} />;

  return (
    <Screen testID="screen-auth">
      <View style={styles.hero}><Fuxi mood="hero" size={160} /></View>
      <Card>
        <SectionTitle>{t('onboarding.languageTitle')}</SectionTitle>
        <LanguagePicker />
      </Card>
      <Text accessibilityRole="header" style={[styles.title, { color: c.text }]}>{t('onboarding.title')}</Text>
      <BodyText muted>{t('onboarding.intro')}</BodyText>
      <EmailForm registering={mode === 'register'} onSwitch={() => go(mode === 'register' ? 'signIn' : 'register')} busy={busy} setBusy={setBusy} />
      {error ? <ErrorText>{error}</ErrorText> : null}
      <Button label={t('auth.google')} variant="secondary" icon="cloud" disabled={busy} onPress={() => void submitGoogle()} />
      <Button label={t('onboarding.restore')} variant="ghost" icon="download" onPress={() => { setRestoreFrom({ kind: 'google' }); go('restore'); }} />
    </Screen>
  );
};

const styles = StyleSheet.create({
  hero: { alignItems: 'center', marginTop: 24 },
  title: { fontSize: TYPE.title, fontWeight: '800', lineHeight: 34 },
});

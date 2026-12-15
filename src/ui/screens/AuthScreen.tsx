/** @file AuthScreen.tsx — First screen after install or sign-out: calm, centred page with one button (Google), a small restore link and the language button in the corner. */
import React, { useState } from 'react';
import { Text, View, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useApp } from '../../state/AppContext';
import { ErrorText } from '../components/Screen';
import { Button } from '../components/Button';
import { Fuxi } from '../icons/Fuxi';
import { useTheme } from '../theme/useTheme';
import { TYPE } from '../theme/tokens';
import { useDirection, useT } from '../i18n';
import { RestoreFromCloud, type RestoreKind } from './RestoreFromCloud';
import { GooglePasswordForm } from './GooglePasswordForm';
import { LanguageButton } from './LanguageButton';

type Mode = 'signIn' | 'googlePassword' | 'restore';

/**
 * Sign-in with Google and the way to restore a backup.
 */
export const AuthScreen = () => {
  const c = useTheme();
  const t = useT();
  const insets = useSafeAreaInsets();
  const direction = useDirection();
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

  /** Google sign-in; a new account sets the backup PIN, an existing backup (cloud or on this phone) is restored with it. */
  const submitGoogle = async () => {
    setError(null);
    setBusy(true);
    const outcome = await signInWithGoogle();
    setBusy(false);
    if (outcome.result === 'needsPassword') go('googlePassword');
    else if (outcome.result === 'needsLocalRestore') { setRestoreFrom({ kind: 'local', hint: t('restore.localHint') }); go('restore'); }
    else if (outcome.result === 'needsRestore') { setRestoreFrom({ kind: 'google', hint: t('auth.restoreFound') }); go('restore'); }
    else if (outcome.result === 'error') setError(outcome.error ?? null);
  };

  if (mode === 'restore') return <RestoreFromCloud initial={restoreFrom.kind} hint={restoreFrom.hint} onBack={() => go('signIn')} />;
  if (mode === 'googlePassword') return <GooglePasswordForm onBack={() => go('signIn')} />;

  return (
    <View testID="screen-auth" style={[styles.page, { backgroundColor: c.bg, paddingTop: insets.top, paddingBottom: insets.bottom + 24, direction }]}>
      <LanguageButton />
      <View style={styles.center}>
        <Fuxi mood="hero" size={168} />
        <Text accessibilityRole="header" style={[styles.title, { color: c.text }]}>{t('auth.title')}</Text>
        <Text style={[styles.subtitle, { color: c.muted }]}>{t('auth.subtitle')}</Text>
      </View>
      <View style={styles.actions}>
        {error ? <ErrorText>{error}</ErrorText> : null}
        <Button label={busy ? t('auth.busy') : t('auth.google')} accessibilityLabel={t('auth.google')} icon="cloud" disabled={busy} onPress={() => void submitGoogle()} />
        <Button label={t('auth.restoreLink')} variant="ghost" onPress={() => { setRestoreFrom({ kind: 'google' }); go('restore'); }} />
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  page: { flex: 1, paddingHorizontal: 28 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 16 },
  title: { fontSize: TYPE.title, fontWeight: '800', lineHeight: 34, textAlign: 'center' },
  subtitle: { fontSize: TYPE.body, lineHeight: 24, textAlign: 'center', maxWidth: 320 },
  actions: { gap: 8 },
});

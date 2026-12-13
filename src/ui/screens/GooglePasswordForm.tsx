/** @file GooglePasswordForm.tsx — After the first Google sign-in: the user sets the backup password. */
import React, { useState } from 'react';
import { useApp } from '../../state/AppContext';
import { Screen, BodyText, ErrorText } from '../components/Screen';
import { Button } from '../components/Button';
import { PasswordFields } from '../components/PasswordFields';
import { useT } from '../i18n';

/**
 * Backup password page for a new Google account.
 * @param props onBack = back to the sign-in.
 */
export const GooglePasswordForm = ({ onBack }: { onBack: () => void }) => {
  const t = useT();
  const finishGoogleSignUp = useApp((s) => s.finishGoogleSignUp);
  const [password, setPassword] = useState('');
  const [repeat, setRepeat] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  /** Sets the first backup password. */
  const submit = async () => {
    setError(null);
    if (password !== repeat) { setError(t('auth.mismatch')); return; }
    setBusy(true);
    setError(await finishGoogleSignUp(password));
    setBusy(false);
  };

  return (
    <Screen testID="screen-auth" title={t('auth.googlePasswordTitle')} onBack={onBack}>
      <BodyText muted>{t('auth.googlePasswordText')}</BodyText>
      <PasswordFields password={password} repeat={repeat} onPassword={setPassword} onRepeat={setRepeat} label={t('backup.password')} repeatLabel={t('backup.passwordRepeat')} />
      {error ? <ErrorText>{error}</ErrorText> : null}
      <Button label={busy ? t('auth.busy') : t('common.next')} disabled={busy || !password} onPress={() => void submit()} />
    </Screen>
  );
};

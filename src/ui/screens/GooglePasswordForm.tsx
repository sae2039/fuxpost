/** @file GooglePasswordForm.tsx — After the first Google sign-in: the user sets the backup PIN (twice). */
import React from 'react';
import { useApp } from '../../state/AppContext';
import { Screen, BodyText, ErrorText } from '../components/Screen';
import { Button } from '../components/Button';
import { PinFields, usePinForm } from '../components/PinFields';
import { useT } from '../i18n';

/**
 * Backup PIN page for a new Google account.
 * @param props onBack = back to the sign-in.
 */
export const GooglePasswordForm = ({ onBack }: { onBack: () => void }) => {
  const t = useT();
  const finishGoogleSignUp = useApp((s) => s.finishGoogleSignUp);
  const { pin, setPin, repeat, setRepeat, error, setError, busy, setBusy } = usePinForm();

  /** Sets the first backup PIN. */
  const submit = async () => {
    setError(null);
    if (pin !== repeat) { setError(t('auth.mismatch')); return; }
    setBusy(true);
    setError(await finishGoogleSignUp(pin));
    setBusy(false);
  };

  return (
    <Screen testID="screen-auth" title={t('auth.googlePasswordTitle')} onBack={onBack}>
      <BodyText muted>{t('auth.googlePasswordText')}</BodyText>
      <PinFields pin={pin} repeat={repeat} onPin={setPin} onRepeat={setRepeat} repeatRequired />
      {error ? <ErrorText>{error}</ErrorText> : null}
      <Button label={busy ? t('auth.busy') : t('common.next')} disabled={busy || !pin} onPress={() => void submit()} />
    </Screen>
  );
};

/** @file ForgotPinFlow.tsx — Forgotten or changed backup PIN: with data on the phone the system confirmation lets the user set a new PIN (data stays, backup is re-encrypted); on a new phone the old backup is deleted after a warning and the user starts fresh. */
import React, { useState } from 'react';
import { useApp } from '../../state/AppContext';
import { Card, BodyText, ErrorText } from '../components/Screen';
import { Button } from '../components/Button';
import { PinFields, usePinForm } from '../components/PinFields';
import type { ProviderConfig } from '../../platform/ports';
import { useT } from '../i18n';

/**
 * The form for a new PIN, typed twice.
 * @param props save = what happens with the checked PIN (returns an error text or null); label = text of the button.
 */
const NewPinForm = ({ save, label }: { save: (pin: string) => Promise<string | null>; label: string }) => {
  const t = useT();
  const { pin, setPin, repeat, setRepeat, error, setError, busy, setBusy } = usePinForm();

  /** Checks both entries and saves. */
  const submit = async () => {
    setError(null);
    if (pin !== repeat) { setError(t('backup.passwordMismatch')); return; }
    setBusy(true);
    setError(await save(pin));
    setBusy(false);
  };

  return (
    <>
      <PinFields pin={pin} repeat={repeat} onPin={setPin} onRepeat={setRepeat} repeatRequired />
      {error ? <ErrorText>{error}</ErrorText> : null}
      <Button label={label} disabled={busy || pin.length === 0} onPress={() => void submit()} />
    </>
  );
};

/**
 * Forgotten-PIN flow.
 * @param props hasLocalData = this phone still holds the data; onDone = the PIN is set; target = the backup place that the deletion affects.
 */
export const ForgotPinFlow = ({ hasLocalData, onDone, target, config }: { hasLocalData: boolean; onDone: () => void; target?: string; config?: ProviderConfig }) => {
  const t = useT();
  const changeBackupPin = useApp((s) => s.changeBackupPin);
  const startOverWithNewPin = useApp((s) => s.startOverWithNewPin);
  const [warned, setWarned] = useState(false);

  /**
   * Sets the new PIN on this phone's data.
   * @param pin New PIN.
   */
  const change = async (pin: string): Promise<string | null> => {
    const failed = await changeBackupPin(pin);
    if (!failed) onDone();
    return failed;
  };

  if (hasLocalData) {
    return (
      <Card>
        <BodyText>{t('forgot.localText')}</BodyText>
        <NewPinForm save={change} label={t('forgot.save')} />
      </Card>
    );
  }
  if (!warned) {
    return (
      <Card>
        <BodyText>{t('forgot.warnText')}</BodyText>
        {target ? <BodyText>{t('forgot.target', { target })}</BodyText> : null}
        <Button label={t('forgot.deleteBackup')} variant="danger" icon="trash" onPress={() => setWarned(true)} />
      </Card>
    );
  }
  return (
    <Card>
      <BodyText>{t('forgot.newText')}</BodyText>
      <NewPinForm save={(pin) => startOverWithNewPin(pin, config)} label={t('forgot.save')} />
    </Card>
  );
};

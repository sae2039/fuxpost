/** @file PinFields.tsx — The one backup PIN: a four-digit field, optionally with a repeat field (hidden digits, number pad). */
import React, { useState } from 'react';
import { TextField } from './TextField';
import { useT } from '../i18n';

const PIN_FIELD = { secureTextEntry: true, keyboardType: 'number-pad', maxLength: 4, autoCapitalize: 'none', autoCorrect: false } as const;

/**
 * PIN field and, when needed, the repeat field.
 * @param props Values, change handlers and whether the PIN has to be typed twice (new PIN) or once (asking for it).
 */
export const PinFields = ({ pin, repeat, onPin, onRepeat, repeatRequired }: {
  pin: string; repeat: string; onPin: (v: string) => void; onRepeat: (v: string) => void; repeatRequired: boolean;
}) => {
  const t = useT();
  return (
    <>
      <TextField label={t('backup.password')} value={pin} onChangeText={onPin} {...PIN_FIELD} />
      {repeatRequired ? <TextField label={t('backup.passwordRepeat')} value={repeat} onChangeText={onRepeat} {...PIN_FIELD} /> : null}
    </>
  );
};

/** State of a PIN form: both fields, the error text and the busy flag. */
export const usePinForm = () => {
  const [pin, setPin] = useState('');
  const [repeat, setRepeat] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  return { pin, setPin, repeat, setRepeat, error, setError, busy, setBusy };
};

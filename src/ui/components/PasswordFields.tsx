/** @file PasswordFields.tsx — Password field plus repeat field with the shared settings (hidden text, no auto-correct). */
import React, { useState } from 'react';
import { TextField } from './TextField';

/**
 * Password and repeat field.
 * @param props Values, change handlers and the two labels.
 */
export const PasswordFields = ({ password, repeat, onPassword, onRepeat, label, repeatLabel }: {
  password: string; repeat: string; onPassword: (v: string) => void; onRepeat: (v: string) => void; label: string; repeatLabel: string;
}) => (
  <>
    <TextField label={label} value={password} onChangeText={onPassword} secureTextEntry autoCapitalize="none" autoCorrect={false} />
    <TextField label={repeatLabel} value={repeat} onChangeText={onRepeat} secureTextEntry autoCapitalize="none" autoCorrect={false} />
  </>
);

/** State of a password form: both fields, the error text and the busy flag. */
export const usePasswordForm = () => {
  const [password, setPassword] = useState('');
  const [repeat, setRepeat] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  return { password, setPassword, repeat, setRepeat, error, setError, busy, setBusy };
};

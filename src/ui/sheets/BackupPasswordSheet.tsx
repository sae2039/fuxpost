/** @file BackupPasswordSheet.tsx — Asks for the backup password (twice) and switches the automatic backup on in the chosen cloud; the password encrypts the backup and is never stored. */
import React, { useState } from 'react';
import { useApp } from '../../state/AppContext';
import type { ProviderConfig } from '../../platform/ports';
import { BottomSheet } from '../components/BottomSheet';
import { Button } from '../components/Button';
import { TextField } from '../components/TextField';
import { BodyText, ErrorText } from '../components/Screen';
import { useT } from '../i18n';

/**
 * Backup password sheet.
 * @param props config = where the backup goes.
 */
export const BackupPasswordSheet = ({ config }: { config: ProviderConfig }) => {
  const t = useT();
  const enableBackup = useApp((s) => s.enableBackup);
  const close = useApp((s) => s.closeSheet);
  const showToast = useApp((s) => s.showToast);
  const [password, setPassword] = useState('');
  const [repeat, setRepeat] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  /** Checks both inputs, switches the backup on and closes the sheet; errors stay in the sheet. */
  const submit = async () => {
    if (password !== repeat) { setError(t('backup.passwordMismatch')); return; }
    setBusy(true);
    const failed = await enableBackup(config, password);
    setBusy(false);
    if (failed) { setError(failed); return; }
    close();
    showToast(t('backup.enabledToast'));
  };

  return (
    <BottomSheet title={t('backup.passwordTitle')} onClose={close} testID="sheet-backupPassword">
      <BodyText muted>{t('backup.passwordHint')}</BodyText>
      <TextField label={t('backup.password')} value={password} onChangeText={setPassword} secureTextEntry autoCapitalize="none" autoCorrect={false} />
      <TextField label={t('backup.passwordRepeat')} value={repeat} onChangeText={setRepeat} secureTextEntry autoCapitalize="none" autoCorrect={false} />
      {error ? <ErrorText>{error}</ErrorText> : null}
      <Button label={t('backup.enable')} icon="cloud" disabled={busy || !password} onPress={() => void submit()} />
    </BottomSheet>
  );
};

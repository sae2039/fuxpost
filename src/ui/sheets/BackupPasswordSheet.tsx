/** @file BackupPasswordSheet.tsx — Asks for a password (twice): switches the automatic backup on in the chosen cloud, or (no config) protects an exported backup file; the password is never stored. */
import React, { useState } from 'react';
import { useApp, useDeps } from '../../state/AppContext';
import type { ProviderConfig } from '../../platform/ports';
import { BottomSheet } from '../components/BottomSheet';
import { Button } from '../components/Button';
import { TextField } from '../components/TextField';
import { BodyText, ErrorText } from '../components/Screen';
import { useT } from '../i18n';

/**
 * Backup password sheet.
 * @param props config = where the backup goes; null = export to a file.
 */
export const BackupPasswordSheet = ({ config }: { config: ProviderConfig | null }) => {
  const t = useT();
  const { output } = useDeps();
  const enableBackup = useApp((s) => s.enableBackup);
  const exportBackupFile = useApp((s) => s.exportBackupFile);
  const close = useApp((s) => s.closeSheet);
  const showToast = useApp((s) => s.showToast);
  const [password, setPassword] = useState('');
  const [repeat, setRepeat] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  /** Switches the backup on, or writes and shares the file; errors stay in the sheet. */
  const submit = async () => {
    if (password !== repeat) { setError(t('backup.passwordMismatch')); return; }
    setBusy(true);
    if (config) {
      const failed = await enableBackup(config, password);
      setBusy(false);
      if (failed) { setError(failed); return; }
      close();
      showToast(t('backup.enabledToast'));
      return;
    }
    const result = await exportBackupFile(password);
    setBusy(false);
    if ('error' in result) { setError(result.error); return; }
    close();
    showToast(t('backup.exportDone'));
    await output.share(result.path);
  };

  return (
    <BottomSheet title={t(config ? 'backup.passwordTitle' : 'backup.fileTitle')} onClose={close} testID="sheet-backupPassword">
      <BodyText muted>{t('backup.passwordHint')}</BodyText>
      <TextField label={t('backup.password')} value={password} onChangeText={setPassword} secureTextEntry autoCapitalize="none" autoCorrect={false} />
      <TextField label={t('backup.passwordRepeat')} value={repeat} onChangeText={setRepeat} secureTextEntry autoCapitalize="none" autoCorrect={false} />
      {error ? <ErrorText>{error}</ErrorText> : null}
      <Button label={t(config ? 'backup.enable' : 'backup.export')} icon="cloud" disabled={busy || !password} onPress={() => void submit()} />
    </BottomSheet>
  );
};

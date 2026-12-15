/** @file BackupPasswordSheet.tsx — Asks for the backup PIN (twice): switches the automatic backup on in the chosen cloud, or (no config) protects an exported backup file; the PIN is never stored. */
import React from 'react';
import { useApp, useDeps } from '../../state/AppContext';
import type { ProviderConfig } from '../../platform/ports';
import { BottomSheet } from '../components/BottomSheet';
import { Button } from '../components/Button';
import { PinFields, usePinForm } from '../components/PinFields';
import { BodyText, ErrorText } from '../components/Screen';
import { useT } from '../i18n';

/**
 * Backup PIN sheet.
 * @param props config = where the backup goes; null = export to a file.
 */
export const BackupPasswordSheet = ({ config }: { config: ProviderConfig | null }) => {
  const t = useT();
  const { output } = useDeps();
  const enableBackup = useApp((s) => s.enableBackup);
  const exportBackupFile = useApp((s) => s.exportBackupFile);
  const close = useApp((s) => s.closeSheet);
  const showToast = useApp((s) => s.showToast);
  const { pin, setPin, repeat, setRepeat, error, setError, busy, setBusy } = usePinForm();

  /** Switches the backup on, or writes and shares the file; errors stay in the sheet. */
  const submit = async () => {
    if (pin !== repeat) { setError(t('backup.passwordMismatch')); return; }
    setBusy(true);
    if (config) {
      const failed = await enableBackup(config, pin);
      setBusy(false);
      if (failed) { setError(failed); return; }
      close();
      showToast(t('backup.enabledToast'));
      return;
    }
    const result = await exportBackupFile(pin);
    setBusy(false);
    if ('error' in result) { setError(result.error); return; }
    close();
    showToast(t('backup.exportDone'));
    await output.share(result.path);
  };

  return (
    <BottomSheet title={t(config ? 'backup.passwordTitle' : 'backup.fileTitle')} fuxi="guard" onClose={close} testID="sheet-backupPassword">
      <BodyText muted>{t('backup.passwordHint')}</BodyText>
      <PinFields pin={pin} repeat={repeat} onPin={setPin} onRepeat={setRepeat} repeatRequired />
      {error ? <ErrorText>{error}</ErrorText> : null}
      <Button label={t(config ? 'backup.enable' : 'backup.export')} icon="cloud" disabled={busy || !pin} onPress={() => void submit()} />
    </BottomSheet>
  );
};

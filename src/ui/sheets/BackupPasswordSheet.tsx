/** @file BackupPasswordSheet.tsx — Asks for the backup PIN (twice): switches the automatic backup on in the chosen cloud, or (no config) protects an exported backup file that is then saved in a folder on the phone or shared; the PIN is never stored. */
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
  const deps = useDeps();
  const enableBackup = useApp((s) => s.enableBackup);
  const exportBackupFile = useApp((s) => s.exportBackupFile);
  const close = useApp((s) => s.closeSheet);
  const showToast = useApp((s) => s.showToast);
  const { pin, setPin, repeat, setRepeat, error, setError, busy, setBusy } = usePinForm();
  const canSaveLocal = typeof deps.picker.pickSaveFolder === 'function';

  /** Switches the backup on; the store shows the outcome (success toast or the real error), which stays in the sheet. */
  const enable = async () => {
    if (pin !== repeat) { setError(t('backup.passwordMismatch')); return; }
    setBusy(true);
    const failed = await enableBackup(config as ProviderConfig, pin);
    setBusy(false);
    if (failed) { setError(failed); return; }
    close();
  };

  /**
   * Writes the file to a folder on the phone or hands it to the share sheet. The message with name and folder comes only after the file is written; closing the folder dialog changes nothing.
   * @param target Where the file goes.
   */
  const exportTo = async (target: 'folder' | 'share') => {
    setError(null);
    if (pin !== repeat) { setError(t('backup.passwordMismatch')); return; }
    setBusy(true);
    const result = await exportBackupFile(pin, target);
    setBusy(false);
    if ('cancelled' in result) return;
    if ('error' in result) { setError(result.error); return; }
    close();
    showToast(result.folder ? t('backup.exportSaved', { name: result.name, folder: result.folder }) : t('backup.exportDone'));
  };

  return (
    <BottomSheet title={t(config ? 'backup.passwordTitle' : 'backup.fileTitle')} fuxi="guard" onClose={close} testID="sheet-backupPassword">
      <BodyText muted>{t('backup.passwordHint')}</BodyText>
      <PinFields pin={pin} repeat={repeat} onPin={setPin} onRepeat={setRepeat} repeatRequired />
      {error ? <ErrorText>{error}</ErrorText> : null}
      {config ? (
        <Button label={t('backup.enable')} icon="cloud" disabled={busy || !pin} onPress={() => void enable()} />
      ) : (
        <>
          <BodyText muted>{t('backup.exportTarget')}</BodyText>
          {canSaveLocal ? <Button label={t('backup.saveLocal')} icon="archive" disabled={busy || !pin} onPress={() => void exportTo('folder')} /> : null}
          <Button label={t('backup.share')} icon="download" variant="secondary" disabled={busy || !pin} onPress={() => void exportTo('share')} />
        </>
      )}
    </BottomSheet>
  );
};

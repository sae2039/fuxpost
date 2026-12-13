/** @file BackupSection.tsx — "Sicherung" in the profile: set up the automatic encrypted Google Drive backup, see its state, back up now, switch it off; setup errors stay visible in plain words (A1). */
import React, { useState } from 'react';
import { useApp, useDeps } from '../../state/AppContext';
import { cloudHasBackup, disableBackup } from '../../services/backupService';
import { formatGerman, formatTime } from '../../domain/dates';
import { Card, SectionTitle, BodyText, ErrorText } from '../components/Screen';
import { SwitchRow } from '../components/Switch';
import { Button } from '../components/Button';
import { useErrorText, useT } from '../i18n';

/**
 * German line for the last backup time.
 * @param iso Time of the last backup, or null.
 */
const lastBackupText = (iso: string | null): string => {
  if (!iso) return 'Noch keine Sicherung';
  const d = new Date(iso);
  return `Letzte Sicherung: ${formatGerman(d)}, ${formatTime(d)}`;
};

/**
 * Backup section of the profile.
 */
export const BackupSection = () => {
  const t = useT();
  const deps = useDeps();
  const errorText = useErrorText();
  const backup = useApp((s) => s.settings.backup);
  const run = useApp((s) => s.run);
  const openSheet = useApp((s) => s.openSheet);
  const backupNow = useApp((s) => s.backupNow);
  const [setupError, setSetupError] = useState<string | null>(null);

  /** Signs in with Google and shows the recovery code; a failure stays on screen with its solution. */
  const setUp = async () => {
    setSetupError(null);
    try {
      const config = { provider: 'google' as const };
      await cloudHasBackup(deps, config);
      openSheet({ kind: 'backupPassword', config });
    } catch (e) {
      setSetupError(errorText(e));
    }
  };

  if (!backup.enabled) {
    return (
      <>
        <SectionTitle>{t('backup.title')}</SectionTitle>
        <Card>
          <BodyText muted>Ohne Sicherung sind deine Briefe weg, wenn dein Handy verloren geht oder kaputtgeht. Fuxpost kann alles verschlüsselt in deinem Google Drive sichern – automatisch nach jeder Änderung. Nur du kannst es mit deinem Sicherungspasswort lesen.</BodyText>
          {setupError ? <ErrorText>{setupError}</ErrorText> : null}
          <Button label={t('backup.setUp')} icon="cloud" onPress={() => void setUp()} />
        </Card>
      </>
    );
  }

  return (
    <>
      <SectionTitle>{t('backup.title')}</SectionTitle>
      <SwitchRow
        label="Automatische Sicherung"
        detail={`Google-Konto: ${backup.account ?? ''}`}
        value
        onChange={(on) => { if (!on) void run(disableBackup, 'Sicherung ist aus – die Kopie in Google Drive bleibt erhalten'); }}
      />
      <Card>
        <BodyText muted>{lastBackupText(backup.lastBackupAt)}</BodyText>
        {backup.lastError ? <ErrorText>{`Fehler: ${backup.lastError}`}</ErrorText> : null}
        <Button label={t('backup.now')} variant="secondary" icon="cloud" onPress={() => void backupNow()} />
      </Card>
    </>
  );
};

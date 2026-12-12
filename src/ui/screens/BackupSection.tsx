/** @file BackupSection.tsx — "Sicherung" in the profile: set up the automatic encrypted Google Drive backup, see its state, back up now, switch it off. */
import React from 'react';
import { Text, StyleSheet } from 'react-native';
import { useApp } from '../../state/AppContext';
import { startBackupSetup, disableBackup } from '../../services/backupService';
import { formatGerman, formatTime } from '../../domain/dates';
import { Card, SectionTitle, BodyText } from '../components/Screen';
import { SwitchRow } from '../components/Switch';
import { Button } from '../components/Button';
import { useTheme } from '../theme/useTheme';
import { TYPE } from '../theme/tokens';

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
  const c = useTheme();
  const backup = useApp((s) => s.settings.backup);
  const run = useApp((s) => s.run);
  const openSheet = useApp((s) => s.openSheet);
  const backupNow = useApp((s) => s.backupNow);

  /** Signs in with Google and shows the recovery code. */
  const setUp = async () => {
    const setup = await run(startBackupSetup);
    if (setup) openSheet({ kind: 'backupCode', setup });
  };

  if (!backup.enabled) {
    return (
      <>
        <SectionTitle>Sicherung</SectionTitle>
        <Card>
          <BodyText muted>Ohne Sicherung sind deine Briefe weg, wenn dein Handy verloren geht oder kaputtgeht. Fuxpost kann alles verschlüsselt in deinem Google Drive sichern – automatisch nach jeder Änderung. Nur du kannst es mit deinem Wiederherstellungscode lesen.</BodyText>
          <Button label="Automatische Sicherung einrichten" icon="cloud" onPress={() => void setUp()} />
        </Card>
      </>
    );
  }

  return (
    <>
      <SectionTitle>Sicherung</SectionTitle>
      <SwitchRow
        label="Automatische Sicherung"
        detail={`Google-Konto: ${backup.account ?? ''}`}
        value
        onChange={(on) => { if (!on) void run(disableBackup, 'Sicherung ist aus – die Kopie in Google Drive bleibt erhalten'); }}
      />
      <Card>
        <BodyText muted>{lastBackupText(backup.lastBackupAt)}</BodyText>
        {backup.lastError ? <Text accessibilityLiveRegion="polite" style={[styles.error, { color: c.traffic.red.fg }]}>{`Fehler: ${backup.lastError}`}</Text> : null}
        <Button label="Jetzt sichern" variant="secondary" icon="cloud" onPress={() => void backupNow()} />
      </Card>
    </>
  );
};

const styles = StyleSheet.create({
  error: { fontSize: TYPE.small, fontWeight: '700' },
});

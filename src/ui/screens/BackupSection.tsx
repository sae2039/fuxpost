/** @file BackupSection.tsx — "Sicherung" in the profile: choose where to back up (Google Drive, sync folder, WebDAV), switch the automatic encrypted backup on with the backup PIN, change that PIN, see its state, back up now, switch it off, export a file; setup errors stay visible in plain words (A1). */
import React, { useEffect, useState } from 'react';
import { View, StyleSheet } from 'react-native';
import { useApp, useDeps } from '../../state/AppContext';
import { cloudHasBackup, disableBackup } from '../../services/backupService';
import type { BackupProvider } from '../../domain/types';
import type { ProviderConfig } from '../../platform/ports';
import { formatGerman, formatTime } from '../../domain/dates';
import { Card, SectionTitle, BodyText, ErrorText } from '../components/Screen';
import { SwitchRow } from '../components/Switch';
import { Button } from '../components/Button';
import { Chip } from '../components/Chip';
import { WebDavFields, type WebDavForm } from '../components/WebDavFields';
import { useErrorText, useT } from '../i18n';
import { ForgotPinFlow } from './ForgotPinFlow';

const PROVIDERS: { id: BackupProvider; label: 'backup.providerGoogle' | 'backup.providerFolder' | 'backup.providerWebdav' }[] = [
  { id: 'google', label: 'backup.providerGoogle' },
  { id: 'folder', label: 'backup.providerFolder' },
  { id: 'webdav', label: 'backup.providerWebdav' },
];

/**
 * German line for the last backup time.
 * @param iso Time of the last backup, or null.
 */
const lastBackupText = (iso: string | null): string => {
  if (!iso) return 'Noch keine Sicherung';
  const d = new Date(iso);
  return `Letzte Sicherung: ${formatGerman(d)}, ${formatTime(d)}`;
};

/** Card with the export button (works with or without the automatic backup). */
const ExportCard = () => {
  const t = useT();
  const openSheet = useApp((s) => s.openSheet);
  return (
    <Card>
      <BodyText muted>{t('backup.exportHint')}</BodyText>
      <Button label={t('backup.export')} variant="secondary" icon="download" onPress={() => openSheet({ kind: 'backupPassword', config: null })} />
    </Card>
  );
};

/** Card for the fixed public backup folder (Documents/FuxPost): granted once, it keeps the encrypted backup when the app is deleted. Only where the phone supports it. */
const PublicFolderCard = () => {
  const t = useT();
  const deps = useDeps();
  const errorText = useErrorText();
  const [granted, setGranted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => { void deps.picker.hasPublicBackupFolder().then(setGranted); }, [deps]);
  if (!deps.picker.publicFolderSupported) return null;

  /** Asks once for the folder. */
  const grant = async () => {
    setError(null);
    try { setGranted(await deps.picker.grantPublicBackupFolder()); } catch (e) { setError(errorText(e)); }
  };

  return (
    <Card>
      <BodyText>{t('backup.publicFolder')}</BodyText>
      <BodyText muted>{t('backup.publicFolderHint')}</BodyText>
      {error ? <ErrorText>{error}</ErrorText> : null}
      {granted ? <BodyText>{t('backup.publicFolderOn')}</BodyText> : <Button label={t('backup.publicFolderPick')} variant="secondary" icon="archive" onPress={() => void grant()} />}
    </Card>
  );
};

/** Choice of the target and the start of the setup (backup is off). */
const BackupSetup = () => {
  const t = useT();
  const deps = useDeps();
  const errorText = useErrorText();
  const openSheet = useApp((s) => s.openSheet);
  const [provider, setProvider] = useState<BackupProvider>('google');
  const [folderUri, setFolderUri] = useState<string | null>(null);
  const [dav, setDav] = useState<WebDavForm>({ url: '', user: '', password: '' });
  const [setupError, setSetupError] = useState<string | null>(null);

  /** Lets the user pick the sync folder. */
  const pickFolder = async () => {
    setSetupError(null);
    try { setFolderUri(await deps.picker.pickBackupFolder()); } catch (e) { setSetupError(errorText(e)); }
  };

  /** Checks the chosen target (sign-in, folder, server) and then asks for the password; a failure stays on screen with its solution. */
  const setUp = async () => {
    setSetupError(null);
    if (provider === 'folder' && !folderUri) { setSetupError(t('restore.needTarget')); return; }
    try {
      const config: ProviderConfig = { provider, folderUri, webdavUrl: dav.url.trim(), webdavUser: dav.user.trim(), webdavPassword: dav.password };
      await cloudHasBackup(deps, config);
      openSheet({ kind: 'backupPassword', config });
    } catch (e) {
      setSetupError(errorText(e));
    }
  };

  return (
    <>
      <SectionTitle>{t('backup.title')}</SectionTitle>
      <Card>
        <BodyText muted>Ohne Sicherung sind deine Briefe weg, wenn dein Handy verloren geht oder kaputtgeht. Fuxpost kann alles verschlüsselt sichern – automatisch nach jeder Änderung. Nur du kannst es mit deinem PIN lesen.</BodyText>
        <BodyText>{t('backup.provider')}</BodyText>
        <View style={styles.chips}>
          {PROVIDERS.map((p) => <Chip key={p.id} label={t(p.label)} selected={provider === p.id} onPress={() => { setProvider(p.id); setSetupError(null); }} />)}
        </View>
        {provider === 'folder' ? (
          <>
            <BodyText muted>{t('backup.folderHint')}</BodyText>
            <Button label={folderUri ? t('restore.folderChosen') : t('restore.pickFolder')} variant="secondary" icon="archive" onPress={() => void pickFolder()} />
          </>
        ) : null}
        {provider === 'webdav' ? <WebDavFields value={dav} onChange={setDav} /> : null}
        {setupError ? <ErrorText>{setupError}</ErrorText> : null}
        <Button label={t('backup.setUp')} icon="cloud" onPress={() => void setUp()} />
      </Card>
    </>
  );
};

/** Button that opens the form for a new backup PIN (after the system confirmation). */
const ChangePin = () => {
  const t = useT();
  const showToast = useApp((s) => s.showToast);
  const [open, setOpen] = useState(false);
  if (!open) return <Button label={t('backup.changePin')} variant="secondary" icon="cloud" onPress={() => setOpen(true)} />;
  return <ForgotPinFlow hasLocalData onDone={() => { setOpen(false); showToast(t('backup.pinChanged')); }} />;
};

/** Status of the running backup (backup is on). */
const BackupStatus = () => {
  const t = useT();
  const backup = useApp((s) => s.settings.backup);
  const run = useApp((s) => s.run);
  const backupNow = useApp((s) => s.backupNow);
  const target = backup.provider === 'folder' ? t('backup.providerFolder') : backup.provider === 'webdav' ? (backup.webdavUrl ?? '') : null;
  return (
    <>
      <SectionTitle>{t('backup.title')}</SectionTitle>
      <SwitchRow
        label="Automatische Sicherung"
        detail={target === null ? `Google-Konto: ${backup.account ?? ''}` : t('backup.target', { target })}
        value
        onChange={(on) => { if (!on) void run(disableBackup, 'Sicherung ist aus – die Kopie in der Cloud bleibt erhalten'); }}
      />
      <Card>
        <BodyText muted>{lastBackupText(backup.lastBackupAt)}</BodyText>
        {backup.lastError ? <ErrorText>{`Fehler: ${backup.lastError}`}</ErrorText> : null}
        <Button label={t('backup.now')} variant="secondary" icon="cloud" onPress={() => void backupNow()} />
      </Card>
      <ChangePin />
    </>
  );
};

/**
 * Backup section of the profile.
 */
export const BackupSection = () => {
  const enabled = useApp((s) => s.settings.backup.enabled);
  return (
    <>
      {enabled ? <BackupStatus /> : <BackupSetup />}
      <PublicFolderCard />
      <ExportCard />
    </>
  );
};

const styles = StyleSheet.create({ chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 } });

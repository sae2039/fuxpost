/** @file RestoreFromCloud.tsx — Restore a backup on a new phone: pick where it is (Google Drive, sync folder, WebDAV, exported file), enter the backup password, replace the local data. */
import React, { useState } from 'react';
import { View, StyleSheet } from 'react-native';
import { useApp, useDeps } from '../../state/AppContext';
import type { ProviderConfig } from '../../platform/ports';
import { Screen, Card, BodyText, ErrorText } from '../components/Screen';
import { Button } from '../components/Button';
import { Chip } from '../components/Chip';
import { TextField } from '../components/TextField';
import { WebDavFields, type WebDavForm } from '../components/WebDavFields';
import { useErrorText, useT } from '../i18n';

/** Where the backup is. */
export type RestoreKind = 'google' | 'folder' | 'webdav' | 'file';

const KINDS: RestoreKind[] = ['google', 'folder', 'webdav', 'file'];

const PROVIDER_OF: Record<RestoreKind, ProviderConfig['provider']> = { google: 'google', folder: 'folder', webdav: 'webdav', file: 'google' };

/**
 * Tells whether the chosen place has what it needs (folder, file or WebDAV address).
 * @param kind Chosen place. @param have What the user picked or typed.
 */
const hasTarget = (kind: RestoreKind, have: { folderUri: string | null; file: Uint8Array | null; url: string }): boolean =>
  ({ google: true, folder: Boolean(have.folderUri), file: Boolean(have.file), webdav: Boolean(have.url.trim()) })[kind];

/**
 * Builds the provider settings of the chosen place.
 * @param kind Chosen place. @param folderUri Picked folder. @param dav WebDAV fields.
 */
const toConfig = (kind: RestoreKind, folderUri: string | null, dav: WebDavForm): ProviderConfig =>
  ({ provider: PROVIDER_OF[kind], folderUri, webdavUrl: dav.url.trim(), webdavUser: dav.user.trim(), webdavPassword: dav.password });

/**
 * The card for the chosen place: folder picker, file picker or WebDAV fields (Google needs nothing).
 * @param props Chosen kind, what is already picked, the WebDAV form and the pick actions.
 */
const TargetCard = ({ kind, folderChosen, fileChosen, dav, onDav, onPickFolder, onPickFile }: {
  kind: RestoreKind; folderChosen: boolean; fileChosen: boolean; dav: WebDavForm; onDav: (v: WebDavForm) => void; onPickFolder: () => void; onPickFile: () => void;
}) => {
  const t = useT();
  if (kind === 'folder') {
    return (
      <Card>
        <BodyText muted>{t('backup.folderHint')}</BodyText>
        <Button label={folderChosen ? t('restore.folderChosen') : t('restore.pickFolder')} variant="secondary" icon="archive" onPress={onPickFolder} />
      </Card>
    );
  }
  if (kind === 'file') return <Card><Button label={fileChosen ? t('restore.fileChosen') : t('restore.pickFile')} variant="secondary" icon="download" onPress={onPickFile} /></Card>;
  if (kind === 'webdav') return <Card><WebDavFields value={dav} onChange={onDav} /></Card>;
  return null;
};

/**
 * State and actions of the restore page.
 * @param initial Preselected place.
 */
const useRestoreForm = (initial: RestoreKind) => {
  const t = useT();
  const errorText = useErrorText();
  const { picker } = useDeps();
  const restoreFromCloud = useApp((s) => s.restoreFromCloud);
  const restoreFromFile = useApp((s) => s.restoreFromFile);
  const [kind, setKind] = useState<RestoreKind>(initial);
  const [folderUri, setFolderUri] = useState<string | null>(null);
  const [file, setFile] = useState<Uint8Array | null>(null);
  const [dav, setDav] = useState<WebDavForm>({ url: '', user: '', password: '' });
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  /**
   * Runs an action; a failure shows its text and solution.
   * @param action What to do.
   */
  const attempt = async (action: () => Promise<void>) => {
    setError(null);
    try { await action(); } catch (e) { setError(errorText(e)); }
  };

  /** Restores from the chosen place; on success the app opens by itself. */
  const submit = async () => {
    setError(null);
    if (!hasTarget(kind, { folderUri, file, url: dav.url })) { setError(t('restore.needTarget')); return; }
    setBusy(true);
    const failed = file && kind === 'file' ? await restoreFromFile(file, password) : await restoreFromCloud(toConfig(kind, folderUri, dav), password);
    setBusy(false);
    setError(failed);
  };

  return {
    kind, dav, setDav, password, setPassword, error, busy, submit,
    folderChosen: Boolean(folderUri), fileChosen: Boolean(file),
    choose: (k: RestoreKind) => { setKind(k); setError(null); },
    pickFolder: () => void attempt(async () => setFolderUri(await picker.pickBackupFolder())),
    pickFile: () => void attempt(async () => setFile(await picker.pickBackupFile())),
  };
};

/**
 * Restore page.
 * @param props initial = preselected place, hint = text under the title, onBack = back to the sign-in.
 */
export const RestoreFromCloud = ({ initial = 'google', hint, onBack }: { initial?: RestoreKind; hint?: string; onBack: () => void }) => {
  const t = useT();
  const f = useRestoreForm(initial);
  return (
    <Screen testID="screen-restore" title={t('restore.title')} onBack={onBack} fuxi="archive">
      <BodyText muted>{hint ?? t('restore.hintCloud')}</BodyText>
      <View style={styles.chips}>
        {KINDS.map((k) => <Chip key={k} label={t(`restore.${k}`)} selected={f.kind === k} onPress={() => f.choose(k)} />)}
      </View>
      <TargetCard kind={f.kind} folderChosen={f.folderChosen} fileChosen={f.fileChosen} dav={f.dav} onDav={f.setDav} onPickFolder={f.pickFolder} onPickFile={f.pickFile} />
      <TextField label={t('backup.password')} value={f.password} onChangeText={f.setPassword} secureTextEntry autoCapitalize="none" autoCorrect={false} />
      {f.error ? <ErrorText>{f.error}</ErrorText> : null}
      <Button label={f.busy ? t('restore.busy') : t('restore.button')} icon="download" disabled={f.busy || !f.password} onPress={() => void f.submit()} />
    </Screen>
  );
};

const styles = StyleSheet.create({ chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 } });

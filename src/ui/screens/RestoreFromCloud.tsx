/** @file RestoreFromCloud.tsx — Restore a backup on a new phone: pick where it is (Google Drive, sync folder, WebDAV, exported file), enter the backup PIN, replace the local data. */
import React, { useEffect, useState } from 'react';
import { View, StyleSheet } from 'react-native';
import { useApp, useDeps } from '../../state/AppContext';
import type { ProviderConfig } from '../../platform/ports';
import { Screen, Card, BodyText, ErrorText } from '../components/Screen';
import { Button } from '../components/Button';
import { Chip } from '../components/Chip';
import { PinFields } from '../components/PinFields';
import { WebDavFields, type WebDavForm } from '../components/WebDavFields';
import { UserError } from '../../domain/userError';
import { isBackupFileName } from '../../domain/backupName';
import { unpackBundle } from '../../domain/backupBundle';
import { hasLocalMirror } from '../../services/mirrorService';
import { useErrorText, useT } from '../i18n';
import { ArchiveSearchScreen } from './ArchiveSearchScreen';
import { ForgotPinFlow } from './ForgotPinFlow';

/** Where the backup is; local = the copy on this phone. */
export type RestoreKind = 'google' | 'folder' | 'webdav' | 'file' | 'local';

const KINDS: Exclude<RestoreKind, 'local'>[] = ['google', 'folder', 'webdav', 'file'];

/**
 * Lets only a Fuxpost backup file through: the name ends in .fxb and the content is a backup bundle.
 * @param file Name and bytes the user picked.
 */
const checkBackupFile = (file: { name: string; bytes: Uint8Array }): void => {
  if (!isBackupFileName(file.name)) throw new UserError('backup.bundleInvalid');
  unpackBundle(file.bytes);
};

const PROVIDER_OF: Record<RestoreKind, ProviderConfig['provider']> = { google: 'google', folder: 'folder', webdav: 'webdav', file: 'google', local: 'google' };

/**
 * Tells whether the chosen place has what it needs (folder, file or WebDAV address).
 * @param kind Chosen place. @param have What the user picked or typed.
 */
const hasTarget = (kind: RestoreKind, have: { folderUri: string | null; file: Uint8Array | null; url: string }): boolean =>
  ({ google: true, local: true, folder: Boolean(have.folderUri), file: Boolean(have.file), webdav: Boolean(have.url.trim()) })[kind];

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
  const deps = useDeps();
  const { picker } = deps;
  const restoreFromCloud = useApp((s) => s.restoreFromCloud);
  const restoreFromFile = useApp((s) => s.restoreFromFile);
  const restoreFromMirror = useApp((s) => s.restoreFromMirror);
  const [kind, setKind] = useState<RestoreKind>(initial);
  const [folderUri, setFolderUri] = useState<string | null>(null);
  const [file, setFile] = useState<Uint8Array | null>(null);
  const [localCopy, setLocalCopy] = useState(false);
  useEffect(() => { void hasLocalMirror(deps).then(setLocalCopy).catch(() => setLocalCopy(false)); }, [deps]);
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
    const failed = kind === 'local' ? await restoreFromMirror(password)
      : file && kind === 'file' ? await restoreFromFile(file, password)
        : await restoreFromCloud(toConfig(kind, folderUri, dav), password);
    setBusy(false);
    setError(failed);
  };

  return {
    config: toConfig(kind, folderUri, dav), kind, dav, setDav, password, setPassword, error, busy, submit,
    folderChosen: Boolean(folderUri), fileChosen: Boolean(file),
    choose: (k: RestoreKind) => { setKind(k); setError(null); },
    pickFolder: () => void attempt(async () => setFolderUri(await picker.pickBackupFolder())),
    pickFile: () => void attempt(async () => {
      // A rejected file also drops the one chosen before, so an old choice is never restored by mistake.
      setFile(null);
      const picked = await picker.pickBackupFile();
      if (!picked) return;
      checkBackupFile(picked);
      setFile(picked.bytes);
    }),
    localCopy,
  };
};

/**
 * Restore page.
 * @param props initial = preselected place, hint = text under the title, onBack = back to the sign-in.
 */
export const RestoreFromCloud = ({ initial = 'google', hint, onBack }: { initial?: RestoreKind; hint?: string; onBack: () => void }) => {
  const t = useT();
  const f = useRestoreForm(initial);
  const hasLocalData = useApp((s) => s.settings.onboardingDone);
  const [forgot, setForgot] = useState(false);
  // Without Internet the file and the copy on this phone still work, so both are offered next to the clouds.
  const kinds: RestoreKind[] = f.localCopy && f.kind !== 'local' ? [...KINDS, 'local'] : KINDS;
  const cloudKind = f.kind === 'google' || f.kind === 'folder' || f.kind === 'webdav';
  if (f.busy) return <ArchiveSearchScreen />;
  if (forgot) {
    return (
      <Screen testID="screen-restore" title={t('forgot.link')} onBack={() => setForgot(false)} fuxi="help">
        <ForgotPinFlow hasLocalData={hasLocalData} onDone={onBack} target={t(`restore.${f.kind}`)} config={f.config} />
      </Screen>
    );
  }
  return (
    <Screen testID="screen-restore" title={t('restore.title')} onBack={onBack} fuxi="archive">
      <BodyText muted>{hint ?? t('restore.hintCloud')}</BodyText>
      {f.kind === 'local' ? null : (
        <View style={styles.chips}>
          {kinds.map((k) => <Chip key={k} label={t(`restore.${k}`)} selected={f.kind === k} onPress={() => f.choose(k)} />)}
        </View>
      )}
      <TargetCard kind={f.kind} folderChosen={f.folderChosen} fileChosen={f.fileChosen} dav={f.dav} onDav={f.setDav} onPickFolder={f.pickFolder} onPickFile={f.pickFile} />
      <PinFields pin={f.password} repeat="" onPin={f.setPassword} onRepeat={() => undefined} repeatRequired={false} />
      {f.error ? <ErrorText>{f.error}</ErrorText> : null}
      <Button label={t('restore.button')} icon="download" disabled={!f.password} onPress={() => void f.submit()} />
      {cloudKind ? <Button label={t('forgot.link')} variant="ghost" onPress={() => setForgot(true)} /> : null}
    </Screen>
  );
};

const styles = StyleSheet.create({ chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 } });

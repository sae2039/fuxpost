/** @file WebDavFields.tsx — The three WebDAV fields (folder address, user, password), shared by the backup setup and the restore page. */
import React from 'react';
import { TextField } from './TextField';
import { useT } from '../i18n';

/** WebDAV connection data as typed. */
export type WebDavForm = { url: string; user: string; password: string };

/**
 * WebDAV fields.
 * @param props Value and change handler.
 */
export const WebDavFields = ({ value, onChange }: { value: WebDavForm; onChange: (v: WebDavForm) => void }) => {
  const t = useT();
  return (
    <>
      <TextField label={t('backup.webdavUrl')} value={value.url} onChangeText={(v) => onChange({ ...value, url: v })} autoCapitalize="none" autoCorrect={false} keyboardType="url" />
      <TextField label={t('backup.webdavUser')} value={value.user} onChangeText={(v) => onChange({ ...value, user: v })} autoCapitalize="none" autoCorrect={false} />
      <TextField label={t('backup.webdavPassword')} value={value.password} onChangeText={(v) => onChange({ ...value, password: v })} secureTextEntry autoCapitalize="none" autoCorrect={false} />
    </>
  );
};

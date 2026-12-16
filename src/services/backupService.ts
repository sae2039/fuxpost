/** @file backupService.ts — Automatic, end-to-end encrypted backup (Google Drive, sync folder or WebDAV) with the user's backup password; restore on a new phone; file export and import. */
import { bytesToUtf8, utf8ToBytes } from '@noble/ciphers/utils.js';
import { bytesToHex, hexToBytes } from '@noble/hashes/utils.js';
import type { BackupState, Letter, Sender, Settings, TimelineEvent } from '../domain/types';
import type { Page, SentDraft } from '../data/letterRepository';
import { DEFAULT_SETTINGS } from '../data/letterRepository';
import { decryptBackup, encryptBackup, keyFromPassword, readBackupSalt } from '../domain/backupCrypto';
import { validateBackupPin, hashPassword } from '../domain/account';
import { UserError } from '../domain/userError';
import { storedFailure } from '../domain/eventText';
import { translate } from '../i18n/translate';
import { resolveLanguage } from '../i18n/languages';
import { packBundle, unpackBundle } from '../domain/backupBundle';
import type { ProviderConfig } from '../platform/ports';
import { calcDueDate } from '../domain/dueDate';
import { pushText } from '../domain/reminders';
import { wipeEverything } from './dataReset';
import { PAGE_PREFIX, SNAPSHOT_FILE, syncMirror } from './mirrorService';
import type { ServiceDeps } from './deps';
import { AI_PROVIDERS, type AiConnection } from '../domain/aiConnection';

const NONCE_LENGTH = 12;
const NOTIFICATION_TITLE = 'Fuxpost';
const EXPORT_FILE = 'fuxpost-sicherung.fxb';

/**
 * Drive file name of one page image.
 * @param pageId Page id.
 */
const pageFile = (pageId: string): string => `${PAGE_PREFIX}${pageId}.fxb`;

/** Everything except the page images, as stored in snapshot.fxb. */
type Snapshot = {
  version: 1;
  account?: { email: string; provider: 'email' | 'google' } | null;
  createdAt: string;
  letters: Letter[];
  senders: Sender[];
  events: TimelineEvent[];
  pages: Page[];
  reminders: { letterId: string; at: string }[];
  drafts: SentDraft[];
  settings: Omit<Settings, 'backup'>;
  /** API key of the AI connection; safe here because the snapshot is encrypted with the backup key. Missing in older backups. */
  aiKey?: string | null;
};

/** Step of a restore that the restore page shows. */
export type RestoreStage = 'files' | 'database';

/** Outcome of one backup run. */
export type BackupResult = 'done' | 'off' | 'offline' | 'failed';

/** Thrown when the cloud holds no Fuxpost backup. */
export class NoBackupFound extends UserError {
  /** Creates the error with a user-facing message. */
  constructor() {
    super('error.noBackup');
    this.name = 'NoBackupFound';
  }
}

/** Where backup files are read from during a restore: the cloud or an imported bundle. */
type FileSource = { download(name: string): Promise<Uint8Array | null> };

const SALT_LENGTH = 16;

/** Key and salt of the current backup set. */
type KeySet = { key: Uint8Array; salt: Uint8Array };

/**
 * Encrypts bytes with a fresh nonce.
 * @param deps Services. @param keys Key and salt. @param plain Content.
 */
const seal = (deps: ServiceDeps, keys: KeySet, plain: Uint8Array): Uint8Array => encryptBackup(keys.key, keys.salt, deps.crypto.randomBytes(NONCE_LENGTH), plain);

/**
 * Stores a new backup state.
 * @param deps Services. @param patch Changed fields.
 */
const saveBackupState = async (deps: ServiceDeps, patch: Partial<BackupState>): Promise<void> => {
  const s = await deps.repo.getSettings();
  await deps.repo.saveSettings({ ...s, backup: { ...s.backup, ...patch } });
};

/**
 * Collects all local data except images.
 * @param deps Services.
 */
const buildSnapshot = async (deps: ServiceDeps): Promise<Snapshot> => {
  const { backup: _local, ...settings } = await deps.repo.getSettings();
  const account = await deps.account.get();
  return {
    version: 1,
    account: account ? { email: account.email, provider: account.provider } : null,
    createdAt: deps.clock.now().toISOString(),
    letters: await deps.repo.listLetters(),
    senders: await deps.repo.listSenders(),
    events: await deps.repo.listAllEvents(),
    pages: await deps.repo.listAllPages(),
    reminders: (await deps.repo.listAllReminders()).map((r) => ({ letterId: r.letterId, at: r.at })),
    drafts: await deps.repo.listSentDrafts(),
    settings,
    aiKey: await deps.aiKey.get(),
  };
};

/**
 * Points the cloud port at the provider of a config.
 * @param deps Services. @param config Provider and target.
 */
const selectProvider = (deps: ServiceDeps, config: ProviderConfig): void => deps.cloud.use(config);

/**
 * Provider config of the saved backup state (WebDAV password from the Secure Store).
 * @param deps Services. @param b Backup state.
 */
const configOf = async (deps: ServiceDeps, b: BackupState): Promise<ProviderConfig> => ({
  provider: b.provider, folderUri: b.folderUri, webdavUrl: b.webdavUrl, webdavUser: b.webdavUser, webdavPassword: await deps.backupCredentials.getWebDavPassword(),
});

/**
 * True when the chosen cloud already holds a Fuxpost backup (signs in first).
 * @param deps Services. @param config Provider and target.
 */
export const cloudHasBackup = async (deps: ServiceDeps, config: ProviderConfig): Promise<boolean> => {
  selectProvider(deps, config);
  await deps.cloud.signIn();
  return (await deps.cloud.list()).includes(SNAPSHOT_FILE);
};

/**
 * Switches the automatic backup on: new salt, key from the password, first run. Replaces a backup in the same cloud.
 * @param deps Services. @param config Provider and target (WebDAV password only here). @param password Backup PIN (four digits).
 */
export const setupBackup = async (deps: ServiceDeps, config: ProviderConfig, password: string): Promise<BackupResult> => {
  const invalid = validateBackupPin(password);
  if (invalid) throw new UserError(invalid);
  selectProvider(deps, config);
  const account = await deps.cloud.signIn();
  await dropSealedPages(deps);
  const salt = deps.crypto.randomBytes(SALT_LENGTH);
  await deps.backupKey.set(await keyFromPassword(password, salt));
  if (config.provider === 'webdav' && config.webdavPassword) await deps.backupCredentials.setWebDavPassword(config.webdavPassword);
  await saveBackupState(deps, {
    enabled: true, provider: config.provider, account, salt: bytesToHex(salt), folderUri: config.folderUri ?? null,
    webdavUrl: config.webdavUrl ?? null, webdavUser: config.webdavUser ?? null, lastBackupAt: null, lastError: null,
  });
  return runBackup(deps);
};

/**
 * Removes the encrypted page images of the old key from the mirror and the cloud (a new PIN means a new key).
 * @param deps Services.
 */
const dropSealedPages = async (deps: ServiceDeps): Promise<void> => {
  for (const name of await deps.mirror.list()) await deps.mirror.remove(name);
  for (const name of await deps.cloud.list()) if (name.startsWith(PAGE_PREFIX)) await deps.cloud.remove(name);
};

/**
 * Encrypts one page image; null when the image is gone locally.
 * @param deps Services. @param keys Key and salt. @param page Page.
 */
const sealPage = async (deps: ServiceDeps, keys: KeySet, page: Page): Promise<Uint8Array | null> => {
  const image = await deps.files.read(page.imagePath).catch(() => null);
  return image ? seal(deps, keys, image) : null;
};

/**
 * Writes the local mirror (snapshot and new page images) and returns the sealed snapshot.
 * @param deps Services. @param keys Key and salt. @param snapshot Current snapshot.
 */
const writeLocalMirror = async (deps: ServiceDeps, keys: KeySet, snapshot: Snapshot): Promise<Uint8Array> => {
  const inMirror = new Set(await deps.mirror.list());
  const files: { name: string; data: Uint8Array }[] = [];
  for (const p of snapshot.pages) {
    if (inMirror.has(pageFile(p.id))) continue;
    const sealed = await sealPage(deps, keys, p);
    if (sealed) files.push({ name: pageFile(p.id), data: sealed });
  }
  const snapshotBlob = seal(deps, keys, utf8ToBytes(JSON.stringify(snapshot)));
  files.push({ name: SNAPSHOT_FILE, data: snapshotBlob });
  await syncMirror(deps, files, new Set(snapshot.pages.map((p) => pageFile(p.id))));
  return snapshotBlob;
};

/**
 * Uploads page images that are not in the Drive yet; an image that is gone locally is skipped.
 * @param deps Services. @param key Backup key. @param pages All pages. @param existing File names in the Drive.
 */
const uploadNewPages = async (deps: ServiceDeps, keys: KeySet, pages: Page[], existing: Set<string>): Promise<void> => {
  for (const p of pages) {
    if (existing.has(pageFile(p.id))) continue;
    const sealed = (await deps.mirror.read(pageFile(p.id))) ?? await sealPage(deps, keys, p);
    if (sealed) await deps.cloud.upload(pageFile(p.id), sealed);
  }
};

/**
 * Backs up everything now; never throws, the outcome and any error end up in the settings.
 * @param deps Services.
 */
export const runBackup = async (deps: ServiceDeps): Promise<BackupResult> => {
  const key = await deps.backupKey.get();
  const settings = await deps.repo.getSettings();
  const state = settings.backup;
  if (!key || !state.enabled || !state.salt) return 'off';
  // An account that is signed out is not backed up until the user signs in again.
  if ((await deps.account.get()) && !settings.signedIn) return 'off';
  const keys: KeySet = { key, salt: hexToBytes(state.salt) };
  let snapshot: Snapshot;
  let snapshotBlob: Uint8Array;
  try {
    snapshot = await buildSnapshot(deps);
    snapshotBlob = await writeLocalMirror(deps, keys, snapshot);
  } catch (e) {
    await saveBackupState(deps, { lastError: storedFailure(e, 'toast.backupFailed') });
    return 'failed';
  }
  if (!(await deps.network.isOnline())) return 'offline';
  try {
    selectProvider(deps, await configOf(deps, state));
    const existing = new Set(await deps.cloud.list());
    await uploadNewPages(deps, keys, snapshot.pages, existing);
    await deps.cloud.upload(SNAPSHOT_FILE, snapshotBlob);
    const kept = new Set(snapshot.pages.map((p) => pageFile(p.id)));
    for (const name of existing) if (name.startsWith(PAGE_PREFIX) && !kept.has(name)) await deps.cloud.remove(name);
    await saveBackupState(deps, { lastBackupAt: snapshot.createdAt, lastError: null });
    return 'done';
  } catch (e) {
    await saveBackupState(deps, { lastError: storedFailure(e, 'toast.backupFailed') });
    return 'failed';
  }
};

/**
 * Downloads and decrypts the page images; returns the pages with their new local paths.
 * @param deps Services. @param key Backup key. @param pages Pages from the snapshot.
 */
const restorePages = async (deps: ServiceDeps, source: FileSource, key: Uint8Array, pages: Page[]): Promise<Page[]> => {
  const restored: Page[] = [];
  for (const p of pages) {
    const blob = await source.download(pageFile(p.id));
    if (blob) restored.push({ ...p, imagePath: await deps.files.write(`${p.id}.jpg`, decryptBackup(key, blob)) });
  }
  return restored;
};

/**
 * Plans the reminders of the snapshot again that are still in the future (notifications belong to the old phone).
 * @param deps Services. @param snap Snapshot.
 */
const rescheduleReminders = async (deps: ServiceDeps, snap: Snapshot): Promise<void> => {
  const now = deps.clock.now();
  const language = resolveLanguage(snap.settings.language, deps.locale);
  const future = snap.reminders.filter((r) => new Date(r.at) > now);
  if (future.length === 0 || !(await deps.notifications.requestPermission())) return;
  for (const r of future) {
    const letter = snap.letters.find((l) => l.id === r.letterId);
    if (!letter || letter.status === 'done') continue;
    const at = new Date(r.at);
    const due = calcDueDate(letter);
    const body = due ? pushText(letter, due, at, snap.settings.hideAmountsOnLockScreen, language) : translate(language, 'push.reminder', { title: letter.title });
    const notificationId = await deps.notifications.schedule(at, NOTIFICATION_TITLE, body, letter.id);
    await deps.repo.saveReminder({ id: deps.ids.next(), letterId: letter.id, at: r.at, channel: 'push', notificationId });
  }
};

/**
 * Writes the snapshot into the (empty) local database.
 * @param deps Services. @param snap Snapshot. @param pages Restored pages. @param backup New backup state.
 */
const writeSnapshot = async (deps: ServiceDeps, snap: Snapshot, pages: Page[], backup: BackupState): Promise<void> => {
  for (const s of snap.senders) await deps.repo.saveSender(s);
  for (const l of snap.letters) await deps.repo.saveLetter(l);
  for (const e of snap.events) await deps.repo.addEvent(e);
  for (const p of pages) await deps.repo.savePage(p);
  for (const d of snap.drafts) await deps.repo.saveSentDraft(d);
  // Defaults first, so settings added after the backup was made get their default value.
  await deps.repo.saveSettings({ ...freshDefaultSettings(), ...snap.settings, signedIn: true, aiConnection: await usableConnection(deps, snap.settings.aiConnection), backup });
};

/**
 * Keeps the backed-up AI connection only when this phone holds its key (restored from the backup or already there);
 * otherwise the profile asks to connect again instead of showing a connection that cannot work.
 * @param deps Services. @param conn Connection from the backup.
 */
const usableConnection = async (deps: ServiceDeps, conn: AiConnection | null | undefined): Promise<AiConnection | null> => {
  if (!conn) return null;
  if (!AI_PROVIDERS[conn.provider].keyRequired) return conn;
  return (await deps.aiKey.get()) ? conn : null;
};

/** Fresh default settings (no shared object references). */
const freshDefaultSettings = (): Settings => JSON.parse(JSON.stringify(DEFAULT_SETTINGS)) as Settings;

/**
 * Decrypts the snapshot and pages of a source, then replaces all local data; a wrong password changes nothing.
 * @param deps Services. @param source Cloud, mirror or bundle. @param password Backup PIN. @param backup New backup state for this phone.
 * @param onStage Told when the page images ('files') and then the data ('database') are restored.
 */
const restoreFrom = async (deps: ServiceDeps, source: FileSource, password: string, backup: (snapshot: Snapshot, salt: Uint8Array) => BackupState, onStage?: (stage: RestoreStage) => void): Promise<{ letters: number; key: Uint8Array }> => {
  const blob = await source.download(SNAPSHOT_FILE);
  if (!blob) throw new NoBackupFound();
  const salt = readBackupSalt(blob);
  const key = await keyFromPassword(password, salt);
  const snap = JSON.parse(bytesToUtf8(decryptBackup(key, blob))) as Snapshot;
  onStage?.('files');
  const pages = await restorePages(deps, source, key, snap.pages);

  onStage?.('database');
  await wipeEverything(deps);
  if (snap.aiKey) await deps.aiKey.set(snap.aiKey);
  await writeSnapshot(deps, snap, pages, backup(snap, salt));
  await restoreAccount(deps, snap, password);
  await rescheduleReminders(deps, snap);
  return { letters: snap.letters.length, key };
};

/**
 * Brings the local account back from the snapshot: an e-mail account gets the backup password as account password, Google needs none; the user is signed in.
 * @param deps Services. @param snap Snapshot. @param password Backup password.
 */
const restoreAccount = async (deps: ServiceDeps, snap: Snapshot, password: string | null): Promise<void> => {
  const a = snap.account;
  if (a?.provider === 'email' && password) {
    const salt = bytesToHex(deps.crypto.randomBytes(SALT_LENGTH));
    await deps.account.set({ email: a.email, provider: 'email', hash: await hashPassword(password, salt), salt });
  } else if (a?.provider === 'google') {
    await deps.account.set({ email: a.email, provider: 'google', hash: null, salt: null });
  }
  await saveSignedIn(deps);
};

/**
 * Marks the user as signed in.
 * @param deps Services.
 */
const saveSignedIn = async (deps: ServiceDeps): Promise<void> => {
  await deps.repo.saveSettings({ ...(await deps.repo.getSettings()), signedIn: true });
};

/**
 * Restores the backup from the chosen cloud on this phone and keeps backing up there with the same password.
 * @param deps Services. @param config Provider and target. @param password Backup password.
 */
export const restoreBackup = async (deps: ServiceDeps, config: ProviderConfig, password: string, onStage?: (stage: RestoreStage) => void): Promise<{ letters: number }> => {
  selectProvider(deps, config);
  const account = await deps.cloud.signIn();
  const result = await restoreFrom(deps, deps.cloud, password, (snap, salt) => ({
    ...DEFAULT_SETTINGS.backup, enabled: true, provider: config.provider, account, salt: bytesToHex(salt), folderUri: config.folderUri ?? null,
    webdavUrl: config.webdavUrl ?? null, webdavUser: config.webdavUser ?? null, lastBackupAt: snap.createdAt,
  }), onStage);
  await deps.backupKey.set(result.key);
  if (config.provider === 'webdav' && config.webdavPassword) await deps.backupCredentials.setWebDavPassword(config.webdavPassword);
  return { letters: result.letters };
};

/**
 * Exports everything as one encrypted file (own salt and key from the password) and returns its path for sharing.
 * @param deps Services. @param password PIN that protects the file (four digits).
 */
export const exportBackup = async (deps: ServiceDeps, password: string): Promise<string> => {
  const invalid = validateBackupPin(password);
  if (invalid) throw new UserError(invalid);
  const salt = deps.crypto.randomBytes(SALT_LENGTH);
  const keys: KeySet = { key: await keyFromPassword(password, salt), salt };
  const snapshot = await buildSnapshot(deps);
  const files = [{ name: SNAPSHOT_FILE, data: seal(deps, keys, utf8ToBytes(JSON.stringify(snapshot))) }];
  for (const p of snapshot.pages) {
    const image = await deps.files.read(p.imagePath).catch(() => null);
    if (image) files.push({ name: pageFile(p.id), data: seal(deps, keys, image) });
  }
  return deps.files.write(EXPORT_FILE, packBundle(files));
};

/**
 * Restores from an exported file; the automatic backup stays off on this phone until the user switches it on.
 * @param deps Services. @param bytes Content of the exported file. @param password Password of the file.
 */
export const importBackup = async (deps: ServiceDeps, bytes: Uint8Array, password: string, onStage?: (stage: RestoreStage) => void): Promise<{ letters: number }> => {
  const files = new Map(unpackBundle(bytes).map((f) => [f.name, f.data]));
  const { letters } = await restoreFrom(deps, { download: async (name) => files.get(name) ?? null }, password, () => ({ ...DEFAULT_SETTINGS.backup }), onStage);
  return { letters };
};

/**
 * Switches the automatic backup off on this phone; the copy in Google Drive stays.
 * @param deps Services.
 */
export const disableBackup = async (deps: ServiceDeps): Promise<void> => {
  await deps.backupKey.clear();
  await deps.cloud.signOut();
  await saveBackupState(deps, { enabled: false, account: null, lastError: null, salt: null });
};

/**
 * Restores from the local mirror after a reinstall (backup PIN); the cloud backup settings of the snapshot stay off until the user signs in.
 * @param deps Services. @param pin Backup PIN. @param onStage Progress callback.
 */
export const restoreFromMirror = async (deps: ServiceDeps, pin: string, onStage?: (stage: RestoreStage) => void): Promise<{ letters: number }> => {
  const { letters } = await restoreFrom(deps, { download: (name) => deps.mirror.read(name) }, pin, () => ({ ...DEFAULT_SETTINGS.backup }), onStage);
  return { letters };
};

/**
 * Deletes every file of the Fuxpost backup in the cloud (used when the account is deleted).
 * @param deps Services.
 */
export const deleteCloudBackup = async (deps: ServiceDeps): Promise<void> => {
  selectProvider(deps, await configOf(deps, (await deps.repo.getSettings()).backup));
  await deps.cloud.signIn();
  for (const name of await deps.cloud.list()) await deps.cloud.remove(name);
};

/** @file backupService.ts — Automatic, end-to-end encrypted backup (Google Drive, sync folder or WebDAV) with the user's backup password; restore on a new phone; file export and import. */
import { bytesToUtf8, utf8ToBytes } from '@noble/ciphers/utils.js';
import { bytesToHex, hexToBytes } from '@noble/hashes/utils.js';
import type { BackupState, Letter, Sender, Settings, TimelineEvent } from '../domain/types';
import type { Page, SentDraft, WorkDraft } from '../data/letterRepository';
import { DEFAULT_SETTINGS } from '../data/letterRepository';
import { decryptBackup, encryptBackup, keyFromPassword, readBackupSalt } from '../domain/backupCrypto';
import { validateBackupPin, hashPassword } from '../domain/account';
import { UserError } from '../domain/userError';
import { storedFailure } from '../domain/eventText';
import { translate } from '../i18n/translate';
import { resolveLanguage } from '../i18n/languages';
import { packBundle, unpackBundle } from '../domain/backupBundle';
import { exportFileName, isOwnBackupFile } from '../domain/backupName';
import type { ProviderConfig } from '../platform/ports';
import { calcDueDate } from '../domain/dueDate';
import { pushText } from '../domain/reminders';
import { clearDeviceKeys } from './dataReset';
import { PAGE_PREFIX, SNAPSHOT_FILE, syncMirror, type NameSet } from './mirrorService';
import type { ServiceDeps } from './deps';
import { AI_PROVIDERS, type AiConnection } from '../domain/aiConnection';

const NONCE_LENGTH = 12;
const NOTIFICATION_TITLE = 'Fuxpost';
/** Share of the progress bar that the page images take; the rest is data and finish. */
const PAGES_SHARE = 80;
const DATA_DONE = 90;
const ALL_DONE = 100;

/** Progress of a backup, export, import or restore. */
export type BackupProgress = { percent: number; step: 'pages' | 'data' | 'upload' | 'finish'; page?: number; pages?: number };
type ReportProgress = (p: BackupProgress) => void;

/**
 * Progress while the page images are handled.
 * @param report Callback or undefined. @param done Pages finished. @param total All pages.
 */
const reportPages = (report: ReportProgress | undefined, done: number, total: number): void =>
  report?.({ percent: total === 0 ? 0 : Math.round((PAGES_SHARE * done) / total), step: 'pages', page: done, pages: total });

/**
 * Tag of a key set in the page file names.
 * @param salt Salt of the key.
 */
const saltTag = (salt: Uint8Array): string => bytesToHex(salt).slice(0, 4);

/**
 * File name of one page image for a key set; the tag keeps pages of an old PIN apart from the new ones.
 * @param pageId Page id. @param salt Salt of the key.
 */
const pageFile = (pageId: string, salt: Uint8Array): string => `${PAGE_PREFIX}${pageId}.${saltTag(salt)}.fxb`;

/**
 * File name of a page image in backups made before the key tag existed.
 * @param pageId Page id.
 */
const legacyPageFile = (pageId: string): string => `${PAGE_PREFIX}${pageId}.fxb`;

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
  /** Unsent letters (free letters and reply drafts); missing in older backups. */
  workDrafts?: WorkDraft[];
  settings: Omit<Settings, 'backup'>;
  /** API key of the AI connection; safe here because the snapshot is encrypted with the backup key. Missing in older backups. */
  aiKey?: string | null;
};

/** Step of a restore that the restore page shows. */
export type RestoreStage = 'files' | 'database';

/** Outcome of one backup run. */
export type BackupResult = 'done' | 'off' | 'offline' | 'failed' | 'busy';

/** True while a backup, restore or target check runs; they never run side by side. */
let lockHeld = false;
/** Callers waiting for the lock, in order. */
const lockQueue: (() => void)[] = [];

/**
 * Runs one backup action alone: setup, restore, import and target checks wait for each other; an automatic run does not wait (see runBackup). The lock is freed after an error as well.
 * @param action What to run.
 */
export const withBackupLock = async <T>(action: () => Promise<T>): Promise<T> => {
  if (lockHeld) await new Promise<void>((resolve) => { lockQueue.push(resolve); });
  else lockHeld = true;
  try {
    return await action();
  } finally {
    const next = lockQueue.shift();
    if (next) next(); else lockHeld = false;
  }
};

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
    workDrafts: await deps.repo.listWorkDrafts(),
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
export const cloudHasBackup = (deps: ServiceDeps, config: ProviderConfig): Promise<boolean> => withBackupLock(async () => {
  selectProvider(deps, config);
  await deps.cloud.signIn();
  return (await deps.cloud.list()).includes(SNAPSHOT_FILE);
});

/**
 * Switches the automatic backup on: new salt, key from the password, first run. The pages of an older key stay in the cloud until the new set is complete, so a failed run never costs the last backup.
 * @param deps Services. @param config Provider and target (WebDAV password only here). @param password Backup PIN (four digits). @param onProgress Progress of the first run.
 */
export const setupBackup = (deps: ServiceDeps, config: ProviderConfig, password: string, onProgress?: ReportProgress, lockHeld = false): Promise<BackupResult> => (lockHeld ? (run: () => Promise<BackupResult>) => run() : withBackupLock)(async () => {
  const invalid = validateBackupPin(password);
  if (invalid) throw new UserError(invalid);
  selectProvider(deps, config);
  const account = await deps.cloud.signIn();
  const salt = deps.crypto.randomBytes(SALT_LENGTH);
  await deps.backupKey.set(await keyFromPassword(password, salt));
  if (config.provider === 'webdav' && config.webdavPassword) await deps.backupCredentials.setWebDavPassword(config.webdavPassword);
  await saveBackupState(deps, {
    enabled: true, provider: config.provider, account, salt: bytesToHex(salt), folderUri: config.folderUri ?? null,
    webdavUrl: config.webdavUrl ?? null, webdavUser: config.webdavUser ?? null, lastBackupAt: null, lastError: null,
  });
  return runBackupUnlocked(deps, onProgress);
});

/**
 * Encrypts one page image; null when the image is gone locally.
 * @param deps Services. @param keys Key and salt. @param page Page.
 */
const sealPage = async (deps: ServiceDeps, keys: KeySet, page: Page): Promise<Uint8Array | null> => {
  const image = await deps.files.read(page.imagePath).catch(() => null);
  return image ? seal(deps, keys, image) : null;
};

/**
 * Writes the local mirror (snapshot and new page images) and returns the sealed snapshot. A page whose image is gone is left out of the snapshot, so the snapshot never points at a missing file.
 * @param deps Services. @param keys Key and salt. @param snapshot Current snapshot; its page list is reduced to the pages that are in the mirror.
 */
const writeLocalMirror = async (deps: ServiceDeps, keys: KeySet, snapshot: Snapshot, owned: NameSet): Promise<Uint8Array> => {
  const inMirror = new Set(await deps.mirror.list());
  const files: { name: string; data: Uint8Array }[] = [];
  const present: Page[] = [];
  for (const p of snapshot.pages) {
    const name = pageFile(p.id, keys.salt);
    if (inMirror.has(name)) { present.push(p); continue; }
    const sealed = await sealPage(deps, keys, p);
    if (!sealed) {
      // A copy of this page from an older key still exists: dropping the page now would lose it for good, so the run stops and the old generation stays.
      if ([...inMirror].some((n) => n === legacyPageFile(p.id) || (n.startsWith(`${PAGE_PREFIX}${p.id}.`) && n.endsWith('.fxb')))) throw new UserError('error.backupIncomplete');
      continue;
    }
    files.push({ name, data: sealed });
    present.push(p);
  }
  snapshot.pages = present;
  const snapshotBlob = seal(deps, keys, utf8ToBytes(JSON.stringify(snapshot)));
  files.push({ name: SNAPSHOT_FILE, data: snapshotBlob });
  await syncMirror(deps, files, new Set(present.map((p) => pageFile(p.id, keys.salt))), owned);
  return snapshotBlob;
};

/**
 * Uploads page images that are not in the cloud yet; a page that cannot be sealed stops the run, so no snapshot is published that points at a missing file.
 * @param deps Services. @param keys Key and salt. @param pages All pages. @param existing File names in the cloud. @param report Progress callback.
 */
const uploadNewPages = async (deps: ServiceDeps, keys: KeySet, pages: Page[], existing: Set<string>, report?: ReportProgress): Promise<void> => {
  reportPages(report, 0, pages.length);
  let done = 0;
  for (const p of pages) {
    const name = pageFile(p.id, keys.salt);
    if (!existing.has(name)) {
      const sealed = (await deps.mirror.read(name)) ?? await sealPage(deps, keys, p);
      if (!sealed) throw new UserError('error.backupIncomplete');
      await deps.cloud.upload(name, sealed);
    }
    done += 1;
    reportPages(report, done, pages.length);
  }
};

/**
 * Names in the cloud that belong to this backup but are not needed any more: tagged page files that are not kept, and untagged page files of pages that are now stored with a tag. Foreign files stay.
 * @param existing File names in the cloud. @param kept Names that must stay. @param pages Pages of the snapshot. @param owned Page files this app wrote earlier (the record in the settings); nothing else is removed.
 */
const obsoleteFiles = (existing: string[], kept: Set<string>, pages: Page[], owned: NameSet): string[] => {
  const legacy = new Set(pages.map((p) => legacyPageFile(p.id)));
  return existing.filter((name) => (owned.has(name) && !kept.has(name)) || legacy.has(name));
};

/**
 * Backs up everything now; never throws, the outcome and any error end up in the settings.
 * @param deps Services. @param onProgress Progress callback (the page images count 0 to 80, the data 90, the end 100).
 */
export const runBackup = async (deps: ServiceDeps, onProgress?: ReportProgress): Promise<BackupResult> => {
  if (lockHeld) return 'busy';
  return withBackupLock(() => runBackupUnlocked(deps, onProgress));
};

/**
 * The backup run itself; the caller holds the lock.
 * @param deps Services. @param onProgress Progress callback.
 */
// fallow-ignore-next-line complexity
const runBackupUnlocked = async (deps: ServiceDeps, onProgress?: ReportProgress): Promise<BackupResult> => {
  const key = await deps.backupKey.get();
  const settings = await deps.repo.getSettings();
  const state = settings.backup;
  if (!key || !state.enabled || !state.salt) return 'off';
  // An account that is signed out is not backed up until the user signs in again.
  if ((await deps.account.get()) && !settings.signedIn) return 'off';
  const keys: KeySet = { key, salt: hexToBytes(state.salt) };
  const owned = new Set(state.pageFiles ?? []);
  let snapshot: Snapshot;
  let snapshotBlob: Uint8Array;
  try {
    snapshot = await buildSnapshot(deps);
    snapshotBlob = await writeLocalMirror(deps, keys, snapshot, owned);
    // The names are recorded as soon as they exist, so a run that stops half way still knows its own files.
    await saveBackupState(deps, { pageFiles: [...new Set([...owned, ...snapshot.pages.map((p) => pageFile(p.id, keys.salt))])] });
  } catch (e) {
    await saveBackupState(deps, { lastError: storedFailure(e, 'toast.backupFailed') });
    return 'failed';
  }
  // A folder on the phone needs no network; the other targets do.
  if (state.provider !== 'folder' && !(await deps.network.isOnline())) return 'offline';
  try {
    selectProvider(deps, await configOf(deps, state));
    const existingNames = await deps.cloud.list();
    const existing = new Set(existingNames);
    await uploadNewPages(deps, keys, snapshot.pages, existing, onProgress);
    onProgress?.({ percent: DATA_DONE, step: 'upload' });
    await deps.cloud.upload(SNAPSHOT_FILE, snapshotBlob);
    const kept = new Set(snapshot.pages.map((p) => pageFile(p.id, keys.salt)));
    for (const name of obsoleteFiles(existingNames, kept, snapshot.pages, owned)) await deps.cloud.remove(name);
    await saveBackupState(deps, { lastBackupAt: snapshot.createdAt, lastError: null, pageFiles: [...kept] });
    onProgress?.({ percent: ALL_DONE, step: 'finish' });
    return 'done';
  } catch (e) {
    await saveBackupState(deps, { lastError: storedFailure(e, 'toast.backupFailed') });
    return 'failed';
  }
};

/**
 * Downloads and decrypts the page images into new files; a missing or damaged page removes the new files again and stops the restore before anything local changes.
 * @param deps Services. @param source Where the files are. @param keys Key and salt of the backup. @param pages Pages from the snapshot. @param report Progress callback.
 */
const restorePages = async (deps: ServiceDeps, source: FileSource, keys: KeySet, pages: Page[], report?: ReportProgress): Promise<Page[]> => {
  const restored: Page[] = [];
  reportPages(report, 0, pages.length);
  try {
    for (const p of pages) {
      const blob = (await source.download(pageFile(p.id, keys.salt))) ?? (await source.download(legacyPageFile(p.id)));
      if (!blob) throw new UserError('error.backupIncomplete');
      restored.push({ ...p, imagePath: await deps.files.write(`${p.id}-${deps.ids.next()}.jpg`, decryptBackup(keys.key, blob)) });
      reportPages(report, restored.length, pages.length);
    }
  } catch (e) {
    for (const p of restored) await deps.files.delete(p.imagePath).catch(() => undefined);
    throw e;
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
  for (const d of snap.workDrafts ?? []) await deps.repo.saveWorkDraft(d);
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
 * True when no id occurs twice.
 * @param items Items with an id.
 */
const idsAreUnique = (items: { id: string }[]): boolean => new Set(items.map((i) => i.id)).size === items.length;

/**
 * Reads and checks a decrypted snapshot before anything local changes: format version, required lists, unique ids, pages that belong to a letter.
 * @param bytes Decrypted snapshot.
 */
// fallow-ignore-next-line complexity
const parseSnapshot = (bytes: Uint8Array): Snapshot => {
  const incomplete = () => new UserError('error.backupIncomplete');
  let raw: unknown;
  try { raw = JSON.parse(bytesToUtf8(bytes)); } catch { throw incomplete(); }
  if (typeof raw !== 'object' || raw === null) throw incomplete();
  const snap = raw as Partial<Snapshot> & { version?: unknown };
  if (typeof snap.version === 'number' && snap.version > 1) throw new UserError('error.backupUnsupported');
  if (snap.version !== 1) throw incomplete();
  const lists = [snap.letters, snap.senders, snap.events, snap.pages, snap.reminders, snap.drafts];
  if (!lists.every(Array.isArray) || typeof snap.settings !== 'object' || snap.settings === null) throw incomplete();
  if (snap.workDrafts !== undefined && !Array.isArray(snap.workDrafts)) throw incomplete();
  const full = snap as Snapshot;
  const unique = [full.letters, full.senders, full.pages, full.drafts, full.workDrafts ?? []].every(idsAreUnique);
  const letterIds = new Set(full.letters.map((l) => l.id));
  if (!unique || !full.pages.every((p) => letterIds.has(p.letterId))) throw incomplete();
  return full;
};

/** The state of this phone before a restore, kept so that a failed restore can put it back. */
type LocalState = { snapshot: Snapshot; backup: BackupState; aiKey: string | null; backupKey: Uint8Array | null; webdavPassword: string | null; account: Awaited<ReturnType<ServiceDeps['account']['get']>> };

/**
 * Reads the local state that a restore replaces.
 * @param deps Services.
 */
const captureLocalState = async (deps: ServiceDeps): Promise<LocalState> => ({
  snapshot: await buildSnapshot(deps),
  backup: (await deps.repo.getSettings()).backup,
  aiKey: await deps.aiKey.get(),
  backupKey: await deps.backupKey.get(),
  webdavPassword: await deps.backupCredentials.getWebDavPassword(),
  account: await deps.account.get(),
});

/**
 * Puts the captured state back after a failed restore: data, drafts, account and keys; the old image files were never deleted.
 * @param deps Services. @param before State before the restore.
 */
const putBackLocalState = async (deps: ServiceDeps, before: LocalState): Promise<void> => {
  await deps.repo.replaceAll(() => writeSnapshot(deps, before.snapshot, before.snapshot.pages, before.backup));
  await deps.repo.saveSettings({ ...(await deps.repo.getSettings()), signedIn: before.snapshot.settings.signedIn });
  if (before.aiKey) await deps.aiKey.set(before.aiKey);
  if (before.backupKey) await deps.backupKey.set(before.backupKey);
  if (before.webdavPassword) await deps.backupCredentials.setWebDavPassword(before.webdavPassword);
  if (before.account) await deps.account.set(before.account);
  await rescheduleReminders(deps, before.snapshot);
};

/**
 * Decrypts the snapshot and pages of a source, checks them completely, then replaces all local data. A wrong PIN, a damaged or incomplete backup, or a failure while writing leaves the phone as it was.
 * @param deps Services. @param source Cloud, mirror or bundle. @param password Backup PIN. @param backup New backup state for this phone.
 * @param onStage Told when the page images ('files') and then the data ('database') are restored. @param onProgress Progress callback.
 */
// fallow-ignore-next-line complexity
const restoreFrom = async (deps: ServiceDeps, source: FileSource, password: string, backup: (snapshot: Snapshot, salt: Uint8Array) => BackupState, onStage?: (stage: RestoreStage) => void, onProgress?: ReportProgress, commit?: (key: Uint8Array) => Promise<void>): Promise<{ letters: number; key: Uint8Array }> => {
  const blob = await source.download(SNAPSHOT_FILE);
  if (!blob) throw new NoBackupFound();
  const salt = readBackupSalt(blob);
  const key = await keyFromPassword(password, salt);
  const snap = parseSnapshot(decryptBackup(key, blob));
  onStage?.('files');
  const pages = await restorePages(deps, source, { key, salt }, snap.pages, onProgress);

  onStage?.('database');
  onProgress?.({ percent: DATA_DONE, step: 'data' });
  const before = await captureLocalState(deps);
  try {
    for (const r of await deps.repo.listAllReminders()) await deps.notifications.cancel(r.notificationId);
    await clearDeviceKeys(deps);
    if (snap.aiKey) await deps.aiKey.set(snap.aiKey);
    // All rows are replaced in one transaction: an abort at any moment leaves the old data.
    await deps.repo.replaceAll(() => writeSnapshot(deps, snap, pages, backup(snap, salt)));
    await restoreAccount(deps, snap, password);
    await rescheduleReminders(deps, snap);
    await commit?.(key);
  } catch (e) {
    await putBackLocalState(deps, before);
    for (const p of pages) await deps.files.delete(p.imagePath).catch(() => undefined);
    throw e;
  }
  const keep = new Set(pages.map((p) => p.imagePath));
  for (const p of before.snapshot.pages) if (!keep.has(p.imagePath)) await deps.files.delete(p.imagePath).catch(() => undefined);
  onProgress?.({ percent: ALL_DONE, step: 'finish' });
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
 * @param deps Services. @param config Provider and target. @param password Backup password. @param onStage Stage callback. @param onProgress Progress callback.
 */
export const restoreBackup = (deps: ServiceDeps, config: ProviderConfig, password: string, onStage?: (stage: RestoreStage) => void, onProgress?: ReportProgress): Promise<{ letters: number }> => withBackupLock(async () => {
  selectProvider(deps, config);
  const account = await deps.cloud.signIn();
  const result = await restoreFrom(deps, deps.cloud, password, (snap, salt) => ({
    ...DEFAULT_SETTINGS.backup, enabled: true, provider: config.provider, account, salt: bytesToHex(salt), folderUri: config.folderUri ?? null,
    webdavUrl: config.webdavUrl ?? null, webdavUser: config.webdavUser ?? null, lastBackupAt: snap.createdAt,
    pageFiles: snap.pages.map((p) => pageFile(p.id, salt)),
  }), onStage, onProgress, async (key) => {
    // Key and password are saved before the old images are released, so a failure here still restores the old phone.
    await deps.backupKey.set(key);
    if (config.provider === 'webdav' && config.webdavPassword) await deps.backupCredentials.setWebDavPassword(config.webdavPassword);
  });
  return { letters: result.letters };
});

/**
 * Exports everything as one portable encrypted file (own salt and key from the password; not wrapped in the device key, so another phone opens it with the PIN alone). A page image that cannot be read stops the export.
 * @param deps Services. @param password PIN that protects the file (four digits). @param onProgress Progress callback; the export stops at 90, the delivery to the target finishes it. @param taken File names already in the target folder; the new name differs from all of them.
 * @returns Path of the file and its name.
 */
export const exportBackup = async (deps: ServiceDeps, password: string, onProgress?: ReportProgress, taken: string[] = []): Promise<{ path: string; name: string }> => {
  const invalid = validateBackupPin(password);
  if (invalid) throw new UserError(invalid);
  const salt = deps.crypto.randomBytes(SALT_LENGTH);
  const keys: KeySet = { key: await keyFromPassword(password, salt), salt };
  const snapshot = await buildSnapshot(deps);
  const files: { name: string; data: Uint8Array }[] = [];
  reportPages(onProgress, 0, snapshot.pages.length);
  for (const p of snapshot.pages) {
    const image = await deps.files.read(p.imagePath).catch(() => null);
    if (!image) throw new UserError('error.backupIncomplete');
    files.push({ name: pageFile(p.id, salt), data: seal(deps, keys, image) });
    reportPages(onProgress, files.length, snapshot.pages.length);
  }
  files.push({ name: SNAPSHOT_FILE, data: seal(deps, keys, utf8ToBytes(JSON.stringify(snapshot))) });
  onProgress?.({ percent: DATA_DONE, step: 'data' });
  const name = exportFileName(deps.clock.now(), taken);
  return { path: await deps.files.writeRaw(name, packBundle(files)), name };
};

/**
 * Restores from an exported file; the automatic backup stays off on this phone until the user switches it on.
 * @param deps Services. @param bytes Content of the exported file. @param password Password of the file. @param onStage Stage callback. @param onProgress Progress callback.
 */
export const importBackup = (deps: ServiceDeps, bytes: Uint8Array, password: string, onStage?: (stage: RestoreStage) => void, onProgress?: ReportProgress): Promise<{ letters: number }> => withBackupLock(async () => {
  const files = new Map(unpackBundle(bytes).map((f) => [f.name, f.data]));
  const { letters } = await restoreFrom(deps, { download: async (name) => files.get(name) ?? null }, password, () => ({ ...DEFAULT_SETTINGS.backup }), onStage, onProgress);
  return { letters };
});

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
 * @param deps Services. @param pin Backup PIN. @param onStage Stage callback. @param onProgress Progress callback.
 */
export const restoreFromMirror = (deps: ServiceDeps, pin: string, onStage?: (stage: RestoreStage) => void, onProgress?: ReportProgress): Promise<{ letters: number }> => withBackupLock(async () => {
  const { letters } = await restoreFrom(deps, { download: (name) => deps.mirror.read(name) }, pin, () => ({ ...DEFAULT_SETTINGS.backup }), onStage, onProgress);
  return { letters };
});

/**
 * Deletes the files of the Fuxpost backup in the cloud (used when the account is deleted): the snapshot, the tagged page files and the untagged page files of known pages. Other files stay.
 * @param deps Services.
 */
export const deleteCloudBackup = async (deps: ServiceDeps, config?: ProviderConfig): Promise<void> => {
  selectProvider(deps, config ?? await configOf(deps, (await deps.repo.getSettings()).backup));
  await deps.cloud.signIn();
  const legacy = new Set((await deps.repo.listAllPages()).map((p) => legacyPageFile(p.id)));
  const recorded = new Set((await deps.repo.getSettings()).backup.pageFiles ?? []);
  for (const name of await deps.cloud.list()) if (isOwnBackupFile(name) || recorded.has(name) || legacy.has(name)) await deps.cloud.remove(name);
};

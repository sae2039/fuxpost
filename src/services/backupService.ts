/** @file backupService.ts — Automatic, end-to-end encrypted backup to the user's Google Drive app folder and restore on a new phone. */
import { bytesToUtf8, utf8ToBytes } from '@noble/ciphers/utils.js';
import type { BackupState, Letter, Sender, Settings, TimelineEvent } from '../domain/types';
import type { Page, SentDraft } from '../data/letterRepository';
import { DEFAULT_SETTINGS } from '../data/letterRepository';
import { createRecoveryCode, decryptBackupV1 as decryptBackup, encryptBackupV1 as encryptBackup, isValidRecoveryCode, keyFromRecoveryCode } from '../domain/recoveryCode';
import { calcDueDate } from '../domain/dueDate';
import { pushText } from '../domain/reminders';
import { wipeEverything } from './dataReset';
import type { ServiceDeps } from './deps';
import { AI_PROVIDERS, type AiConnection } from '../domain/aiConnection';

const SNAPSHOT_FILE = 'snapshot.fxb';
const PAGE_PREFIX = 'page-';
const NONCE_LENGTH = 12;
const NOTIFICATION_TITLE = 'Fuxpost';

/**
 * Drive file name of one page image.
 * @param pageId Page id.
 */
const pageFile = (pageId: string): string => `${PAGE_PREFIX}${pageId}.fxb`;

/** Everything except the page images, as stored in snapshot.fxb. */
type Snapshot = {
  version: 1;
  createdAt: string;
  letters: Letter[];
  senders: Sender[];
  events: TimelineEvent[];
  pages: Page[];
  reminders: { letterId: string; at: string }[];
  drafts: SentDraft[];
  settings: Omit<Settings, 'backup'>;
};

/** What the setup sheet shows: the code to write down, the Google account and whether a backup already exists. */
export type BackupSetup = { code: string; account: string; existingBackup: boolean };

/** Outcome of one backup run. */
export type BackupResult = 'done' | 'off' | 'offline' | 'failed';

/** Thrown for a code that is not 12 valid words. */
export class InvalidRecoveryCode extends Error {
  /** Creates the error with a user-facing message. */
  constructor() {
    super('Bitte die 12 Wörter des Wiederherstellungscodes vollständig und richtig eingeben.');
    this.name = 'InvalidRecoveryCode';
  }
}

/** Thrown when the Google account holds no Fuxpost backup. */
export class NoBackupFound extends Error {
  /** Creates the error with a user-facing message. */
  constructor() {
    super('In diesem Google-Konto gibt es keine Fuxpost-Sicherung.');
    this.name = 'NoBackupFound';
  }
}

/**
 * Encrypts bytes with a fresh nonce.
 * @param deps Services. @param key Backup key. @param plain Content.
 */
const seal = (deps: ServiceDeps, key: Uint8Array, plain: Uint8Array): Uint8Array => encryptBackup(key, deps.crypto.randomBytes(NONCE_LENGTH), plain);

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
  return {
    version: 1,
    createdAt: deps.clock.now().toISOString(),
    letters: await deps.repo.listLetters(),
    senders: await deps.repo.listSenders(),
    events: await deps.repo.listAllEvents(),
    pages: await deps.repo.listAllPages(),
    reminders: (await deps.repo.listAllReminders()).map((r) => ({ letterId: r.letterId, at: r.at })),
    drafts: await deps.repo.listSentDrafts(),
    settings,
  };
};

/**
 * Step 1 of the setup: signs in with Google and creates the recovery code; stores nothing yet.
 * @param deps Services.
 */
export const startBackupSetup = async (deps: ServiceDeps): Promise<BackupSetup> => {
  const account = await deps.cloud.signIn();
  const existingBackup = (await deps.cloud.list()).includes(SNAPSHOT_FILE);
  return { code: createRecoveryCode(deps.crypto.randomBytes(16)), account, existingBackup };
};

/**
 * Step 2, after the user wrote the code down: keeps the key, switches the backup on and runs it once.
 * @param deps Services. @param setup Result of step 1.
 */
export const confirmBackupSetup = async (deps: ServiceDeps, setup: BackupSetup): Promise<BackupResult> => {
  await deps.backupKey.set(keyFromRecoveryCode(setup.code));
  await saveBackupState(deps, { enabled: true, account: setup.account, lastBackupAt: null, lastError: null });
  return runBackup(deps);
};

/**
 * Uploads page images that are not in the Drive yet; an image that is gone locally is skipped.
 * @param deps Services. @param key Backup key. @param pages All pages. @param existing File names in the Drive.
 */
const uploadNewPages = async (deps: ServiceDeps, key: Uint8Array, pages: Page[], existing: Set<string>): Promise<void> => {
  for (const p of pages) {
    if (existing.has(pageFile(p.id))) continue;
    const image = await deps.files.read(p.imagePath).catch(() => null);
    if (image) await deps.cloud.upload(pageFile(p.id), seal(deps, key, image));
  }
};

/**
 * Backs up everything now; never throws, the outcome and any error end up in the settings.
 * @param deps Services.
 */
export const runBackup = async (deps: ServiceDeps): Promise<BackupResult> => {
  const key = await deps.backupKey.get();
  if (!key || !(await deps.repo.getSettings()).backup.enabled) return 'off';
  if (!(await deps.network.isOnline())) return 'offline';
  try {
    const snapshot = await buildSnapshot(deps);
    const existing = new Set(await deps.cloud.list());
    await uploadNewPages(deps, key, snapshot.pages, existing);
    await deps.cloud.upload(SNAPSHOT_FILE, seal(deps, key, utf8ToBytes(JSON.stringify(snapshot))));
    const kept = new Set(snapshot.pages.map((p) => pageFile(p.id)));
    for (const name of existing) if (name.startsWith(PAGE_PREFIX) && !kept.has(name)) await deps.cloud.remove(name);
    await saveBackupState(deps, { lastBackupAt: snapshot.createdAt, lastError: null });
    return 'done';
  } catch (e) {
    await saveBackupState(deps, { lastError: e instanceof Error ? e.message : 'Sicherung fehlgeschlagen.' });
    return 'failed';
  }
};

/**
 * Downloads and decrypts the page images; returns the pages with their new local paths.
 * @param deps Services. @param key Backup key. @param pages Pages from the snapshot.
 */
const restorePages = async (deps: ServiceDeps, key: Uint8Array, pages: Page[]): Promise<Page[]> => {
  const restored: Page[] = [];
  for (const p of pages) {
    const blob = await deps.cloud.download(pageFile(p.id));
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
  const future = snap.reminders.filter((r) => new Date(r.at) > now);
  if (future.length === 0 || !(await deps.notifications.requestPermission())) return;
  for (const r of future) {
    const letter = snap.letters.find((l) => l.id === r.letterId);
    if (!letter || letter.status === 'done') continue;
    const at = new Date(r.at);
    const due = calcDueDate(letter);
    const body = due ? pushText(letter, due, at, snap.settings.hideAmountsOnLockScreen) : `Erinnerung: ${letter.title}`;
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
  await deps.repo.saveSettings({ ...freshDefaultSettings(), ...snap.settings, aiConnection: await usableConnection(deps, snap.settings.aiConnection), backup });
};

/**
 * Keeps the backed-up AI connection only when this phone still holds its key (keys are never in the backup);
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
 * Restores a backup on this phone; local data is replaced only after the code was verified against the backup.
 * @param deps Services. @param code The 12 words as typed.
 */
export const restoreBackup = async (deps: ServiceDeps, code: string): Promise<{ letters: number }> => {
  if (!isValidRecoveryCode(code)) throw new InvalidRecoveryCode();
  const account = await deps.cloud.signIn();
  const blob = await deps.cloud.download(SNAPSHOT_FILE);
  if (!blob) throw new NoBackupFound();
  const key = keyFromRecoveryCode(code);
  const snap = JSON.parse(bytesToUtf8(decryptBackup(key, blob))) as Snapshot;
  const pages = await restorePages(deps, key, snap.pages);

  await wipeEverything(deps);
  await writeSnapshot(deps, snap, pages, { ...DEFAULT_SETTINGS.backup, enabled: true, account, lastBackupAt: snap.createdAt, lastError: null });
  await rescheduleReminders(deps, snap);
  await deps.backupKey.set(key);
  return { letters: snap.letters.length };
};

/**
 * Switches the automatic backup off on this phone; the copy in Google Drive stays.
 * @param deps Services.
 */
export const disableBackup = async (deps: ServiceDeps): Promise<void> => {
  await deps.backupKey.clear();
  await deps.cloud.signOut();
  await saveBackupState(deps, { enabled: false, account: null, lastError: null });
};

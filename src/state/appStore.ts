/** @file appStore.ts — App state (zustand): loaded data, lock state, open sheet, toast, and the bridge from UI actions to services. */
import { createStore, type StoreApi } from 'zustand/vanilla';
import type { Letter, Sender, Settings, SetupStep, TimelineEvent } from '../domain/types';
import type { SentDraft, WorkDraft } from '../data/letterRepository';
import { DEFAULT_SETTINGS } from '../data/letterRepository';
import { validateBackupPin } from '../domain/account';
import { createSampleLetter } from '../domain/sampleLetter';
import type { AppDeps } from './appDeps';
import type { OutgoingLetter } from '../services/sendService';
import type { LetterLayout } from '../domain/letterLayouts';
import { withBackupLock, runBackup, restoreBackup, setupBackup, importBackup, exportBackup, restoreFromMirror as restoreFromMirrorService, deleteCloudBackup, type BackupProgress, type BackupResult, type RestoreStage } from '../services/backupService';
import { folderLabel } from '../domain/backupName';
import type { MessageKey } from '../i18n/translate';
import { deleteAccountEverywhere } from '../services/accountDeletion';
import { signInGoogle, completeGoogleSignUp, signOut, type GoogleResult } from '../services/accountService';
import type { ProviderConfig, StoredAccount } from '../platform/ports';
import { UserError } from '../domain/userError';
import { translate } from '../i18n/translate';
import { decodeEvent, encodeEvent } from '../domain/eventText';
import { SignInCancelled } from '../platform/ports';
import { resolveLanguage, type Language } from '../i18n/languages';
import type { Tone } from '../domain/tone';

/** A running backup, restore or export for the progress dialog. */
export type ProgressState = { title: MessageKey; percent: number; page?: number; pages?: number; step?: BackupProgress['step'] };

/** Type of the exported backup file when it is shared or saved. */
const BACKUP_FILE_MIME = 'application/octet-stream';

/** Result of an export: the saved file, an error text, or the user closed the folder dialog. */
export type ExportOutcome = { path: string; name: string; folder: string | null } | { error: string } | { cancelled: true };

/** The AI's revision of a letter: who runs it (a draft id) and the proposal waiting for "Übernehmen". */
type ReviseState = { owner: string | null; result: { owner: string; body: string; tone?: Tone } | null };

/** Quiet time after which the app locks again (spec P6, A5). */
const RELOCK_AFTER_MS = 5 * 60_000;

/** The last touch is written at most this often. */
const TOUCH_WRITE_MS = 10_000;

/** Quiet time after the last change before the automatic backup runs. */
const BACKUP_DELAY_MS = 5_000;

/** Store options (tests use a short backup delay). */
type StoreOptions = { backupDelayMs?: number };

/**
 * Toast for a manual backup.
 * @param result Outcome. @param error Stored error text. @param lang Active language.
 */
const backupToast = (result: BackupResult, error: string | null, lang: Language): string | null => {
  if (result === 'done') return translate(lang, 'toast.backedUp');
  if (result === 'offline') return translate(lang, 'toast.offlineBackup');
  if (result === 'failed') return error ? decodeEvent(error, lang) : translate(lang, 'toast.backupFailed');
  return null;
};

/**
 * Toast after a restore.
 * @param lang Active language. @param letters Number of restored letters.
 */
const restoredToast = (lang: Language, letters: number): string =>
  letters === 1 ? translate(lang, 'toast.restoredOne') : translate(lang, 'toast.restoredMany', { n: letters });

/**
 * Text of a failed action in the user's language (errors with a key are translated).
 * @param e Thrown value. @param lang Active language.
 */
const errorText = (e: unknown, lang: Language): string => {
  if (e instanceof UserError) return translate(lang, e.key, e.vars);
  return e instanceof Error ? e.message : translate(lang, 'common.error');
};

/** The one bottom sheet that can be open at a time. */
type SheetState =
  | { kind: 'import' }
  | { kind: 'notifications' }
  | { kind: 'folder'; letterId: string }
  | { kind: 'editFacts'; letterId: string }
  | { kind: 'original'; letterId: string }
  | { kind: 'remind'; letterId: string }
  | { kind: 'done'; letterId: string }
  | { kind: 'advertising'; letterId: string }
  | { kind: 'sender'; senderId: string }
  | { kind: 'editDetails'; letterId: string }
  | { kind: 'send'; outgoing: OutgoingLetter; layout: LetterLayout; onSent?: () => void }
  | { kind: 'signature' }
  | { kind: 'senderProfile'; onDone: () => void }
  | { kind: 'backupPassword'; config: ProviderConfig | null }
  | { kind: 'aiPreview'; text: string; resolve: (ok: boolean) => void };

/** Result of the Google button: where to go next, or the error text (cancelled = nothing to show). */
type GoogleOutcome = { result: GoogleResult | 'cancelled' | 'error'; error?: string };

/** State and actions of the app. */
export type AppState = {
  ready: boolean;
  /** Step of a running restore ('files', then 'database'), or null; the restore page shows it. */
  restoreStage: RestoreStage | null;
  /** The running backup, restore or export (shown in the progress dialog), or null. */
  progress: ProgressState | null;
  /** True while a manual backup, restore or export runs; a second one is refused. */
  backupBusy: boolean;
  /** The local account (e-mail and how it signs in), or null. */
  account: Pick<StoredAccount, 'email' | 'provider'> | null;
  letters: Letter[];
  senders: Sender[];
  settings: Settings;
  sent: SentDraft[];
  /** Letters in progress that are not sent yet, most recently changed first. */
  workDrafts: WorkDraft[];
  events: Record<string, TimelineEvent[]>;
  locked: boolean;
  biometricsAvailable: boolean;
  toast: string | null;
  sheet: SheetState | null;
  startLetterId: string | null;
  /** True after the setup: the app opens on the scan page. */
  startOnScan: boolean;
  load(): Promise<void>;
  refresh(): Promise<void>;
  /** Reloads only the letters in progress (used by the editor's autosave). */
  refreshWorkDrafts(): Promise<void>;
  showToast(message: string): void;
  clearToast(): void;
  /** The running AI revision/regeneration and the proposal it left. */
  revise: ReviseState;
  /** Claims the single AI run for a draft; false when one is already running. Clears the old proposal. */
  startRevise(owner: string): boolean;
  /** Ends the run; a proposal is kept for the draft that started it. */
  finishRevise(result?: { body: string; tone?: Tone }): void;
  clearReviseResult(): void;
  openSheet(sheet: SheetState): void;
  closeSheet(): void;
  confirmSend(text: string): Promise<boolean>;
  run<T>(action: (deps: AppDeps) => Promise<T>, successToast?: string | ((result: T) => string | null)): Promise<T | undefined>;
  /** The active app and native language. */
  language(): Language;
  updateSettings(patch: Partial<Settings>): Promise<void>;
  finishOnboarding(startLetterId?: string | null, scan?: boolean): Promise<void>;
  createSample(): Promise<string>;
  unlockWithBiometrics(): Promise<boolean>;
  /** Notes a touch of the user; the time is written at most every 10 seconds. */
  touch(): void;
  /** Locks when more than five minutes passed since the last touch. */
  checkIdleLock(): void;
  /** Sets a new backup PIN after the system confirmation (fingerprint, Face ID or device lock); the backup is written again. */
  changeBackupPin(pin: string): Promise<string | null>;
  /** Forgotten PIN on a phone without data: deletes the old backup, then sets the new PIN. */
  startOverWithNewPin(pin: string, target?: ProviderConfig): Promise<string | null>;
  handleAppState(state: string): void;
  /** Runs a form action and returns its error text, or null. */
  form(action: () => Promise<void>): Promise<string | null>;
  /** Backs up now; without quiet, the result is shown as a toast. */
  backupNow(quiet?: boolean): Promise<void>;
  /** Remembers the setup page the user reached, so an interrupted setup continues there. */
  setSetupStep(step: SetupStep): Promise<void>;
  signInWithGoogle(): Promise<GoogleOutcome>;
  /** Finishes the first Google sign-in with a new backup password. */
  finishGoogleSignUp(backupPassword: string): Promise<string | null>;
  signOutAccount(): Promise<void>;
  /** Deletes the account and all data (cloud, mirror, phone) after the owner confirmed; returns an error text, 'cancelled' or null on success. */
  deleteAccount(): Promise<string | 'cancelled' | null>;
  /** Restores from the local copy with the backup PIN; returns an error text or null on success. */
  restoreFromMirror(pin: string): Promise<string | null>;
  /** Restores the backup of the chosen cloud with the backup password; returns an error text or null on success. */
  restoreFromCloud(config: ProviderConfig, password: string): Promise<string | null>;
  /** Restores from an exported file the user picked; returns an error text or null on success. */
  restoreFromFile(bytes: Uint8Array, password: string): Promise<string | null>;
  /** Switches the automatic backup on; returns an error text or null on success. */
  enableBackup(config: ProviderConfig, password: string): Promise<string | null>;
  /** Exports an encrypted file into a folder the user picks ('folder') or to the share sheet ('share'). */
  exportBackupFile(password: string, target: 'folder' | 'share'): Promise<ExportOutcome>;
};

/** A store bound to one dependency set. */
export type AppStore = StoreApi<AppState>;

/**
 * Tells whether a lock can be shown at all: lock on, onboarding done, and a system authentication (biometrics or device lock) present.
 * @param s Settings. @param authAvailable System authentication available on the device.
 */
const canLock = (s: Settings, authAvailable: boolean): boolean => s.onboardingDone && s.lockEnabled && authAvailable;

/**
 * Creates the app store for the given dependencies.
 * @param deps Real or test dependencies. @param options Backup delay.
 */
export const createAppStore = (deps: AppDeps, options: StoreOptions = {}): AppStore =>
  createStore<AppState>((set, get) => {
    const delay = options.backupDelayMs ?? BACKUP_DELAY_MS;
    let backupTimer: ReturnType<typeof setTimeout> | null = null;
    let backupRunning: Promise<void> | null = null;
    /** Time of the last touch (kept in memory; written to the settings every 10 seconds at most). */
    let lastActive: number | null = null;
    let lastWrite: number | null = null;

    /** Locks the app and drops open sheets and readable copies of page images. */
    const lockNow = (): void => {
      set({ locked: true, sheet: null });
      void deps.files.clearViews();
    };

    /** Remembers the touch time in memory and, when due, in the settings. */
    const markActive = (force = false): void => {
      const now = deps.clock.now().getTime();
      lastActive = now;
      if (!force && lastWrite !== null && now - lastWrite < TOUCH_WRITE_MS) return;
      lastWrite = now;
      void deps.repo.getSettings().then((cur) => deps.repo.saveSettings({ ...cur, lastActiveAt: now }));
    };

    /** True when the user has to unlock: more than five quiet minutes since the last touch. */
    const idleTooLong = (): boolean => lastActive !== null && deps.clock.now().getTime() - lastActive > RELOCK_AFTER_MS;

    /** The system confirmation (fingerprint, Face ID or device lock); a phone without one needs none. */
    const confirmOwner = async (): Promise<boolean> => !(await deps.biometrics.isAvailable()) || deps.biometrics.authenticate(translate(get().language(), 'lock.prompt'));

    /** Stops a planned backup. */
    const cancelPlannedBackup = (): void => {
      if (backupTimer) clearTimeout(backupTimer);
      backupTimer = null;
    };

    /** Plans one backup after a quiet time; further changes push it back. */
    const scheduleBackup = (): void => {
      if (!get().settings.backup.enabled) return;
      cancelPlannedBackup();
      backupTimer = setTimeout(() => { backupTimer = null; void get().backupNow(true); }, delay);
    };

    /** Remembers the restore step for the restore page. */
    const onStage = (stage: RestoreStage): void => { set({ restoreStage: stage }); };

    /** Text for a refused second start. */
    const busyText = (): string => translate(get().language(), 'error.backupBusy');

    /**
     * Runs one manual action with the progress dialog; the busy flag and the dialog are cleared at the end, also after an error.
     * @param title Title in the dialog. @param action What to run; it reports its progress.
     */
    const track = async <T>(title: MessageKey, action: (report: (p: BackupProgress) => void) => Promise<T>): Promise<T> => {
      set({ backupBusy: true, progress: { title, percent: 0 } });
      try {
        return await action((p) => set({ progress: { title, percent: p.percent, page: p.page, pages: p.pages, step: p.step } }));
      } finally {
        set({ backupBusy: false, progress: null });
      }
    };

    /**
     * The error text of a backup run that did not end well (offline or failed), or null.
     * @param result Outcome of the run.
     */
    const outcomeError = (result: BackupResult): string | null => {
      const lang = get().language();
      if (result === 'failed') {
        const stored = get().settings.backup.lastError;
        return stored ? decodeEvent(stored, lang) : translate(lang, 'toast.backupFailed');
      }
      return result === 'offline' ? translate(lang, 'toast.offlineBackup') : null;
    };
    /** Runs a restore, opens the app unlocked and says how many letters came back. */
    const restoreAndOpen = async (title: MessageKey, restore: (report: (p: BackupProgress) => void) => Promise<{ letters: number }>): Promise<void> => {
      try {
        const { letters } = await track(title, restore);
        set({ startLetterId: null, startOnScan: false, locked: false });
        get().showToast(restoredToast(get().language(), letters));
      } finally {
        set({ restoreStage: null });
      }
    };

    return {
    ready: false,
    restoreStage: null,
    progress: null,
    backupBusy: false,
    account: null,
    letters: [],
    senders: [],
    settings: JSON.parse(JSON.stringify(DEFAULT_SETTINGS)) as Settings,
    sent: [],
    workDrafts: [],
    events: {},
    locked: false,
    biometricsAvailable: false,
    toast: null,
    revise: { owner: null, result: null },
    sheet: null,
    startLetterId: null,
    startOnScan: false,

    /** Loads everything at start and decides whether to lock. */
    async load() {
      const biometricsAvailable = await deps.biometrics.isAvailable();
      await get().refresh();
      // Phones that were set up before accounts existed stay signed in without an account.
      const { onboardingDone, signedIn } = get().settings;
      if (onboardingDone && !signedIn && !get().account) await get().updateSettings({ signedIn: true });
      lastActive = get().settings.lastActiveAt;
      lastWrite = lastActive;
      const mustLock = canLock(get().settings, biometricsAvailable) && idleTooLong();
      set({ ready: true, biometricsAvailable, locked: mustLock });
      if (!mustLock) markActive();
      if (get().settings.backup.enabled) void get().backupNow(true);
    },

    /** Reloads letters, senders, settings, send log and timelines from the database. */
    async refresh() {
      const [letters, senders, settings, sent, workDrafts] = await Promise.all([
        deps.repo.listLetters(), deps.repo.listSenders(), deps.repo.getSettings(), deps.repo.listSentDrafts(), deps.repo.listWorkDrafts(),
      ]);
      const events: Record<string, TimelineEvent[]> = {};
      for (const l of letters) events[l.id] = await deps.repo.listEvents(l.id);
      const stored = await deps.account.get();
      set({ letters, senders, settings, sent, workDrafts, events, account: stored ? { email: stored.email, provider: stored.provider } : null });
    },

    /** Reloads the letters in progress. */
    async refreshWorkDrafts() {
      set({ workDrafts: await deps.repo.listWorkDrafts() });
    },

    /** Shows a short message at the bottom. */
    showToast(message) {
      set({ toast: message });
    },

    /** Hides the message. */
    clearToast() {
      set({ toast: null });
    },

    /** Claims the AI run in one step, so two taps before the next render start only one request. */
    startRevise(owner) {
      if (get().revise.owner !== null) return false;
      set({ revise: { owner, result: null } });
      return true;
    },

    /** Ends the AI run and keeps its proposal for the draft that asked. */
    finishRevise(result) {
      const owner = get().revise.owner;
      set({ revise: { owner: null, result: owner && result ? { owner, ...result } : null } });
    },

    /** Drops the proposal (after "Übernehmen" or "Verwerfen"). */
    clearReviseResult() {
      set({ revise: { ...get().revise, result: null } });
    },

    /** Opens a bottom sheet (replaces an open one). */
    openSheet(sheet) {
      set({ sheet });
    },

    /** Closes the open bottom sheet. */
    closeSheet() {
      set({ sheet: null });
    },

    /** Shows the text that would go to the AI and resolves with the user's answer ("Senden" = true). */
    confirmSend(text) {
      return new Promise<boolean>((resolve) => { set({ sheet: { kind: 'aiPreview', text, resolve } }); });
    },

    /** Runs a service action, reloads data and shows a success or error message. */
    async run(action, successToast) {
      try {
        const result = await action(deps);
        await get().refresh();
        const msg = typeof successToast === 'function' ? successToast(result) : successToast;
        if (msg) get().showToast(msg);
        scheduleBackup();
        return result;
      } catch (e) {
        await get().refresh();
        get().showToast(errorText(e, get().language()));
        return undefined;
      }
    },

    /** The active language: the user's choice, else the device language. */
    language() {
      return resolveLanguage(get().settings.language, deps.locale);
    },

    /** Stores changed settings. */
    async updateSettings(patch) {
      await deps.repo.saveSettings({ ...(await deps.repo.getSettings()), ...patch });
      await get().refresh();
      scheduleBackup();
    },

    /** Marks the onboarding as done; the app then opens on the given letter (sample) or on the start screen. */
    async finishOnboarding(startLetterId = null, scan = false) {
      set({ startLetterId, startOnScan: scan, locked: false });
      await get().updateSettings({ onboardingDone: true, setupStep: 'name' });
    },

    /** Stores the sample letter and returns its id. */
    async createSample() {
      const { letter, sender } = createSampleLetter(deps.clock.now());
      await deps.repo.saveSender(sender);
      await deps.repo.saveLetter(letter);
      await deps.repo.addEvent({ id: deps.ids.next(), letterId: letter.id, date: letter.receivedOn, kind: 'received', text: encodeEvent('event.sample') });
      await get().refresh();
      scheduleBackup();
      return letter.id;
    },

    /** Unlocks with fingerprint, Face ID or the device lock. */
    async unlockWithBiometrics() {
      const ok = await deps.biometrics.authenticate(translate(get().language(), 'lock.prompt'));
      if (ok) {
        set({ locked: false });
        markActive(true);
      }
      return ok;
    },

    touch() {
      markActive();
    },

    checkIdleLock() {
      if (!get().locked && canLock(get().settings, get().biometricsAvailable) && idleTooLong()) lockNow();
    },

    async changeBackupPin(pin) {
      const invalid = validateBackupPin(pin);
      if (invalid) return translate(get().language(), invalid);
      if (!(await confirmOwner())) return translate(get().language(), 'pin.notConfirmed');
      const b = get().settings.backup;
      const config: ProviderConfig = { provider: b.provider, folderUri: b.folderUri, webdavUrl: b.webdavUrl, webdavUser: b.webdavUser, webdavPassword: await deps.backupCredentials.getWebDavPassword() };
      cancelPlannedBackup();
      // The system confirmation proves the owner; a signed-out phone is signed in again so the new backup is written.
      const wasSignedIn = get().settings.signedIn;
      if (!wasSignedIn) await get().updateSettings({ signedIn: true });
      if (get().backupBusy) return busyText();
      let result: BackupResult = 'done';
      const error = await get().form(() => track('progress.backup', async (report) => { result = await setupBackup(deps, config, pin, report); }));
      const failed = error ?? outcomeError(result);
      if (failed && !wasSignedIn) await get().updateSettings({ signedIn: false });
      return failed;
    },

    async startOverWithNewPin(pin, target) {
      const invalid = validateBackupPin(pin);
      if (invalid) return translate(get().language(), invalid);
      if (get().backupBusy) return busyText();
      let result: BackupResult = 'done';
      const error = await get().form(async () => {
        // Deleting, clearing the copy and setting up again run under the backup lock, so no automatic run publishes in between.
        result = await track('progress.backup', (report) => withBackupLock(async () => {
          await deleteCloudBackup(deps, target);
          await deps.mirror.clear();
          return completeGoogleSignUp(deps, pin, report, true);
        }));
      });
      return error ?? outcomeError(result);
    },

    /** Saves the touch time and the latest changes when the app goes to the background; checks the idle time when it returns. */
    handleAppState(state) {
      if (state === 'background') {
        markActive(true);
        // The app may be closed for good now: save the latest changes at once.
        if (get().settings.backup.enabled) void get().backupNow(true);
        return;
      }
      if (state === 'active') get().checkIdleLock();
    },

    /** Backs up now (one run at a time); a planned backup is no longer needed. */
    async backupNow(quiet = false) {
      cancelPlannedBackup();
      if (get().backupBusy) return;
      if (backupRunning) await backupRunning;
      let result: BackupResult = 'off';
      backupRunning = (async () => { result = quiet ? await runBackup(deps) : await track('progress.backup', (report) => runBackup(deps, report)); })();
      try { await backupRunning; } finally { backupRunning = null; }
      await get().refresh();
      const msg = backupToast(result, get().settings.backup.lastError, get().language());
      if (!quiet && msg) get().showToast(msg);
    },

    /** Runs an account or backup action for a form: returns its error text, or null on success. */
    async form(action) {
      try {
        await action();
        await get().refresh();
        return null;
      } catch (e) {
        await get().refresh();
        return errorText(e, get().language());
      }
    },

    async setSetupStep(step) {
      await get().updateSettings({ setupStep: step });
    },

    async signInWithGoogle() {
      try {
        const result = await signInGoogle(deps);
        await get().refresh();
        return { result };
      } catch (e) {
        await get().refresh();
        if (e instanceof SignInCancelled) return { result: 'cancelled' };
        return { result: 'error', error: errorText(e, get().language()) };
      }
    },

    async finishGoogleSignUp(backupPassword) {
      if (get().backupBusy) return busyText();
      let result: BackupResult = 'done';
      const error = await get().form(async () => { result = await track('progress.backup', (report) => completeGoogleSignUp(deps, backupPassword, report)); });
      return error ?? outcomeError(result);
    },

    async deleteAccount() {
      cancelPlannedBackup();
      if (backupRunning) await backupRunning;
      const result: { outcome: 'deleted' | 'cancelled' } = { outcome: 'cancelled' };
      const error = await get().form(async () => { result.outcome = await deleteAccountEverywhere(deps, confirmOwner); });
      if (error) return error;
      if (result.outcome === 'deleted') set({ locked: false, sheet: null, startLetterId: null, startOnScan: false });
      return result.outcome === 'cancelled' ? 'cancelled' : null;
    },

    async restoreFromMirror(pin) {
      if (get().backupBusy) return busyText();
      return get().form(async () => {
        await restoreAndOpen('progress.restore', (report) => restoreFromMirrorService(deps, pin, onStage, report));
      });
    },

    async signOutAccount() {
      cancelPlannedBackup();
      if (backupRunning) await backupRunning;
      await signOut(deps);
      set({ sheet: null });
      await get().refresh();
    },

    /** Restores the backup and opens the app unlocked (the password proves it is the owner). */
    async restoreFromCloud(config, password) {
      if (get().backupBusy) return busyText();
      const error = await get().form(async () => {
        await restoreAndOpen('progress.restore', (report) => restoreBackup(deps, config, password, onStage, report));
      });
      return error;
    },

    async restoreFromFile(bytes, password) {
      if (get().backupBusy) return busyText();
      return get().form(async () => {
        await restoreAndOpen('progress.import', (report) => importBackup(deps, bytes, password, onStage, report));
      });
    },

    async enableBackup(config, password) {
      if (get().backupBusy) return busyText();
      let result: BackupResult = 'done';
      const error = await get().form(async () => { result = await track('progress.backup', (report) => setupBackup(deps, config, password, report)); });
      const failed = error ?? outcomeError(result);
      if (!failed) get().showToast(translate(get().language(), 'backup.enabledToast'));
      return failed;
    },

    async exportBackupFile(password, target) {
      if (get().backupBusy) return { error: busyText() };
      set({ backupBusy: true });
      try {
        let dirUri: string | null = null;
        let taken: string[] = [];
        if (target === 'folder') {
          dirUri = await deps.picker.pickSaveFolder();
          if (!dirUri) return { cancelled: true };
          taken = await deps.output.listFolder(dirUri).catch(() => []);
        }
        const title: MessageKey = 'progress.export';
        set({ progress: { title, percent: 0 } });
        const report = (p: BackupProgress) => set({ progress: { title, percent: p.percent, page: p.page, pages: p.pages, step: p.step } });
        const file = await exportBackup(deps, password, report, taken);
        if (dirUri) {
          await deps.output.saveFile(dirUri, file.name, file.path, BACKUP_FILE_MIME);
          await deps.files.delete(file.path).catch(() => undefined);
        } else {
          await deps.output.share(file.path, BACKUP_FILE_MIME);
        }
        report({ percent: 100, step: 'finish' });
        return { path: file.path, name: file.name, folder: dirUri ? folderLabel(dirUri) : null };
      } catch (e) {
        return { error: errorText(e, get().language()) };
      } finally {
        set({ backupBusy: false, progress: null });
      }
    },
  };
  });

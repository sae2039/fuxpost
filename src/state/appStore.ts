/** @file appStore.ts — App state (zustand): loaded data, lock state, open sheet, toast, and the bridge from UI actions to services. */
import { createStore, type StoreApi } from 'zustand/vanilla';
import type { Letter, Sender, Settings, SetupStep, TimelineEvent } from '../domain/types';
import type { SentDraft } from '../data/letterRepository';
import { DEFAULT_SETTINGS } from '../data/letterRepository';
import { hashPin, isValidPinFormat } from '../domain/pin';
import { createSampleLetter } from '../domain/sampleLetter';
import type { AppDeps } from './appDeps';
import type { OutgoingLetter } from '../services/sendService';
import type { LetterLayout } from '../domain/letterLayouts';
import { runBackup, restoreBackup, setupBackup, importBackup, exportBackup, restoreFromMirror as restoreFromMirrorService, type RestoreSecret, type BackupResult } from '../services/backupService';
import { deleteAccountEverywhere } from '../services/accountDeletion';
import { setupLock, resetPin, remainingLockSeconds, unlockWithPin as unlockKeyWithPin } from '../services/keyService';
import { hasLocalMirror } from '../services/mirrorService';
import { signInGoogle, completeGoogleSignUp, signOut, type GoogleResult } from '../services/accountService';
import type { ProviderConfig, StoredAccount } from '../platform/ports';
import { UserError } from '../domain/userError';
import { translate } from '../i18n/translate';
import { SignInCancelled } from '../platform/ports';
import { resolveLanguage, type Language } from '../i18n/languages';

/** Time in the background after which the app locks again (spec P6). */
const RELOCK_AFTER_MS = 5 * 60_000;

/** Quiet time after the last change before the automatic backup runs. */
const BACKUP_DELAY_MS = 5_000;

/** Store options (tests use a short backup delay). */
type StoreOptions = { backupDelayMs?: number };

/**
 * Toast for a manual backup.
 * @param result Outcome. @param error Stored error text.
 */
const backupToast = (result: BackupResult, error: string | null): string | null => {
  if (result === 'done') return 'Gesichert';
  if (result === 'offline') return 'Offline – die Sicherung folgt, sobald du online bist';
  if (result === 'failed') return error ?? 'Sicherung fehlgeschlagen.';
  return null;
};

/**
 * Text of a failed action in the user's language (errors with a key are translated).
 * @param e Thrown value. @param lang Active language.
 */
const errorText = (e: unknown, lang: Language): string => {
  if (e instanceof UserError) return translate(lang, e.key, e.vars);
  return e instanceof Error ? e.message : 'Etwas ist schiefgelaufen.';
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
  | { kind: 'send'; outgoing: OutgoingLetter; layout: LetterLayout }
  | { kind: 'signature' }
  | { kind: 'senderProfile'; onDone: () => void }
  | { kind: 'backupPassword'; config: ProviderConfig | null }
  | { kind: 'aiPreview'; text: string; resolve: (ok: boolean) => void };

/** Result of the Google button: where to go next, or the error text (cancelled = nothing to show). */
type GoogleOutcome = { result: GoogleResult | 'cancelled' | 'error'; error?: string };

/** State and actions of the app. */
export type AppState = {
  ready: boolean;
  /** The local account (e-mail and how it signs in), or null. */
  account: Pick<StoredAccount, 'email' | 'provider'> | null;
  letters: Letter[];
  senders: Sender[];
  settings: Settings;
  sent: SentDraft[];
  events: Record<string, TimelineEvent[]>;
  locked: boolean;
  biometricsAvailable: boolean;
  toast: string | null;
  sheet: SheetState | null;
  startLetterId: string | null;
  /** True after the setup: the app opens on the scan page. */
  startOnScan: boolean;
  backgroundSince: number | null;
  /** The 24 recovery words to show once after a PIN was set; null when there is nothing to show. */
  recoveryWords: string[] | null;
  /** True when the wrapped data keys exist, i.e. a PIN is set (also when the settings hold no PIN hash). */
  hasLockKeys: boolean;
  /** True on a fresh install that still has a local backup in the app folder. */
  localMirror: boolean;
  load(): Promise<void>;
  refresh(): Promise<void>;
  showToast(message: string): void;
  clearToast(): void;
  openSheet(sheet: SheetState): void;
  closeSheet(): void;
  confirmSend(text: string): Promise<boolean>;
  run<T>(action: (deps: AppDeps) => Promise<T>, successToast?: string | ((result: T) => string | null)): Promise<T | undefined>;
  /** The active app and native language. */
  language(): Language;
  updateSettings(patch: Partial<Settings>): Promise<void>;
  finishOnboarding(startLetterId?: string | null, scan?: boolean): Promise<void>;
  createSample(): Promise<string>;
  setPin(pin: string): Promise<boolean>;
  unlockWithPin(pin: string): Promise<boolean>;
  unlockWithBiometrics(): Promise<boolean>;
  /** Checks a PIN without unlocking (confirmations). */
  verifyPin(pin: string): Promise<boolean>;
  /** Seconds the PIN pad is locked after too many wrong tries. */
  lockSeconds(): Promise<number>;
  /** Hides the recovery words after the user saved them. */
  dismissRecovery(): void;
  /** Sets a new PIN after the 24 words (or the backup password) proved the owner; returns an error text or null. */
  resetPinWith(secret: string, newPin: string): Promise<string | null>;
  /** Leaves the local-restore page for the normal sign-in. */
  skipLocalRestore(): void;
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
  deleteAccount(confirm: () => Promise<boolean>): Promise<string | 'cancelled' | null>;
  /** Restores from the local mirror with the backup password or the 24 words; returns an error text or null on success. */
  restoreFromMirror(secret: RestoreSecret): Promise<string | null>;
  /** Restores the backup of the chosen cloud with the backup password; returns an error text or null on success. */
  restoreFromCloud(config: ProviderConfig, password: string): Promise<string | null>;
  /** Restores from an exported file the user picked; returns an error text or null on success. */
  restoreFromFile(bytes: Uint8Array, password: string): Promise<string | null>;
  /** Switches the automatic backup on; returns an error text or null on success. */
  enableBackup(config: ProviderConfig, password: string): Promise<string | null>;
  /** Exports an encrypted file and returns its path, or an error text. */
  exportBackupFile(password: string): Promise<{ path: string } | { error: string }>;
};

/** A store bound to one dependency set. */
export type AppStore = StoreApi<AppState>;

/**
 * Tells whether a lock can be shown at all: lock on, onboarding done, and a PIN or biometrics present.
 * @param s Settings. @param biometrics Biometrics available on the device.
 */
const canLock = (s: Settings, biometrics: boolean, lockKeys = false): boolean => s.onboardingDone && s.lockEnabled && (Boolean(s.pinHash) || lockKeys || biometrics);

/**
 * Creates the app store for the given dependencies.
 * @param deps Real or test dependencies. @param options Backup delay.
 */
export const createAppStore = (deps: AppDeps, options: StoreOptions = {}): AppStore =>
  createStore<AppState>((set, get) => {
    const delay = options.backupDelayMs ?? BACKUP_DELAY_MS;
    let backupTimer: ReturnType<typeof setTimeout> | null = null;
    let backupRunning: Promise<void> | null = null;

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

    return {
    ready: false,
    account: null,
    letters: [],
    senders: [],
    settings: JSON.parse(JSON.stringify(DEFAULT_SETTINGS)) as Settings,
    sent: [],
    events: {},
    locked: false,
    biometricsAvailable: false,
    toast: null,
    sheet: null,
    startLetterId: null,
    startOnScan: false,
    backgroundSince: null,
    recoveryWords: null,
    hasLockKeys: false,
    localMirror: false,

    /** Loads everything at start and decides whether to lock. */
    async load() {
      const biometricsAvailable = await deps.biometrics.isAvailable();
      await get().refresh();
      // Phones that were set up before accounts existed stay signed in without an account.
      const { onboardingDone, signedIn } = get().settings;
      if (onboardingDone && !signedIn && !get().account) await get().updateSettings({ signedIn: true });
      const fresh = !get().settings.onboardingDone && !get().settings.signedIn;
      const hasLockKeys = Boolean(await deps.dataKeyStore.get());
      set({ ready: true, biometricsAvailable, hasLockKeys, locked: canLock(get().settings, biometricsAvailable, hasLockKeys), localMirror: fresh ? await hasLocalMirror(deps) : false });
      if (get().settings.backup.enabled) void get().backupNow(true);
    },

    /** Reloads letters, senders, settings, send log and timelines from the database. */
    async refresh() {
      const [letters, senders, settings, sent] = await Promise.all([
        deps.repo.listLetters(), deps.repo.listSenders(), deps.repo.getSettings(), deps.repo.listSentDrafts(),
      ]);
      const events: Record<string, TimelineEvent[]> = {};
      for (const l of letters) events[l.id] = await deps.repo.listEvents(l.id);
      const stored = await deps.account.get();
      set({ letters, senders, settings, sent, events, account: stored ? { email: stored.email, provider: stored.provider } : null });
    },

    /** Shows a short message at the bottom. */
    showToast(message) {
      set({ toast: message });
    },

    /** Hides the message. */
    clearToast() {
      set({ toast: null });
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
      await deps.repo.addEvent({ id: deps.ids.next(), letterId: letter.id, date: letter.receivedOn, kind: 'received', text: 'Musterbrief geladen' });
      await get().refresh();
      scheduleBackup();
      return letter.id;
    },

    /** Sets a new 4-digit PIN and switches the lock on; returns false for an invalid format. */
    async setPin(pin) {
      if (!isValidPinFormat(pin)) return false;
      const salt = deps.crypto.randomSalt();
      await get().updateSettings({ pinSalt: salt, pinHash: await hashPin(pin, salt, deps.crypto.sha256), lockEnabled: true });
      set({ recoveryWords: (await setupLock(deps, pin, deps.dataKey)).recoveryWords, hasLockKeys: true });
      return true;
    },

    /** Unlocks when the PIN opens the wrapped data key (or, on a phone without lock keys, matches the stored hash). */
    async unlockWithPin(pin) {
      const ok = await get().verifyPin(pin);
      if (ok) set({ locked: false });
      return ok;
    },

    /** Checks a PIN without unlocking. */
    async verifyPin(pin) {
      if (!isValidPinFormat(pin)) return false;
      if (await deps.dataKeyStore.get()) return (await unlockKeyWithPin(deps, pin)) !== null;
      const { pinHash, pinSalt } = get().settings;
      if (!pinHash || !pinSalt) return false;
      return (await hashPin(pin, pinSalt, deps.crypto.sha256)) === pinHash;
    },

    async lockSeconds() {
      return remainingLockSeconds(deps);
    },

    dismissRecovery() {
      set({ recoveryWords: null });
    },

    skipLocalRestore() {
      set({ localMirror: false });
    },

    async resetPinWith(secret, newPin) {
      if (!isValidPinFormat(newPin)) return translate(get().language(), 'profile.pinFormat');
      const words = secret.trim().split(/\s+/);
      return get().form(async () => {
        if (words.length === 24) {
          const setup = await resetPin(deps, { words }, newPin);
          const salt = deps.crypto.randomSalt();
          await deps.repo.saveSettings({ ...(await deps.repo.getSettings()), pinSalt: salt, pinHash: await hashPin(newPin, salt, deps.crypto.sha256), lockEnabled: true });
          set({ recoveryWords: setup.recoveryWords, locked: false });
          return;
        }
        if (await hasLocalMirror(deps)) await restoreFromMirrorService(deps, { password: secret });
        else await restoreBackup(deps, { provider: 'google' }, secret);
        await get().setPin(newPin);
        set({ locked: false });
      });
    },

    /** Unlocks with Face ID / fingerprint. */
    async unlockWithBiometrics() {
      const ok = await deps.biometrics.authenticate();
      if (ok) set({ locked: false });
      return ok;
    },

    /** Locks again after more than 5 minutes in the background. */
    handleAppState(state) {
      const now = deps.clock.now().getTime();
      if (state === 'background') {
        set({ backgroundSince: now });
        // The app may be closed for good now: save the latest changes at once.
        if (get().settings.backup.enabled) void get().backupNow(true);
        return;
      }
      if (state !== 'active') return;
      const since = get().backgroundSince;
      set({ backgroundSince: null });
      if (since !== null && now - since > RELOCK_AFTER_MS && canLock(get().settings, get().biometricsAvailable, get().hasLockKeys)) {
        set({ locked: true, sheet: null });
        void deps.files.clearViews();
      }
    },

    /** Backs up now (one run at a time); a planned backup is no longer needed. */
    async backupNow(quiet = false) {
      cancelPlannedBackup();
      if (backupRunning) await backupRunning;
      let result: BackupResult = 'off';
      backupRunning = (async () => { result = await runBackup(deps); })();
      try { await backupRunning; } finally { backupRunning = null; }
      await get().refresh();
      const msg = backupToast(result, get().settings.backup.lastError);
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
      return get().form(() => completeGoogleSignUp(deps, backupPassword));
    },

    async deleteAccount(confirm) {
      cancelPlannedBackup();
      if (backupRunning) await backupRunning;
      const result: { outcome: 'deleted' | 'cancelled' } = { outcome: 'cancelled' };
      const error = await get().form(async () => { result.outcome = await deleteAccountEverywhere(deps, confirm); });
      if (error) return error;
      if (result.outcome === 'deleted') set({ locked: false, sheet: null, startLetterId: null, startOnScan: false });
      return result.outcome === 'cancelled' ? 'cancelled' : null;
    },

    async restoreFromMirror(secret) {
      return get().form(async () => {
        const { letters } = await restoreFromMirrorService(deps, secret);
        set({ startLetterId: null, startOnScan: false, locked: false });
        get().showToast(`${letters} ${letters === 1 ? 'Brief' : 'Briefe'} wiederhergestellt`);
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
      const error = await get().form(async () => {
        const { letters } = await restoreBackup(deps, config, password);
        set({ startLetterId: null, startOnScan: false, locked: false });
        get().showToast(`${letters} ${letters === 1 ? 'Brief' : 'Briefe'} wiederhergestellt`);
      });
      return error;
    },

    async restoreFromFile(bytes, password) {
      return get().form(async () => {
        const { letters } = await importBackup(deps, bytes, password);
        set({ startLetterId: null, startOnScan: false, locked: false });
        get().showToast(`${letters} ${letters === 1 ? 'Brief' : 'Briefe'} wiederhergestellt`);
      });
    },

    async enableBackup(config, password) {
      return get().form(async () => { await setupBackup(deps, config, password); });
    },

    async exportBackupFile(password) {
      try {
        return { path: await exportBackup(deps, password) };
      } catch (e) {
        return { error: errorText(e, get().language()) };
      }
    },
  };
  });

/** @file appStore.ts — App state (zustand): loaded data, lock state, open sheet, toast, and the bridge from UI actions to services. */
import { createStore, type StoreApi } from 'zustand/vanilla';
import type { Letter, Sender, Settings, TimelineEvent } from '../domain/types';
import type { SentDraft } from '../data/letterRepository';
import { DEFAULT_SETTINGS } from '../data/letterRepository';
import { hashPin, isValidPinFormat } from '../domain/pin';
import { createSampleLetter } from '../domain/sampleLetter';
import type { AppDeps } from './appDeps';
import type { OutgoingLetter } from '../services/sendService';

/** Time in the background after which the app locks again (spec P6). */
export const RELOCK_AFTER_MS = 5 * 60_000;

/** The one bottom sheet that can be open at a time. */
export type SheetState =
  | { kind: 'import' }
  | { kind: 'notifications' }
  | { kind: 'folder'; letterId: string }
  | { kind: 'editFacts'; letterId: string }
  | { kind: 'original'; letterId: string }
  | { kind: 'remind'; letterId: string }
  | { kind: 'done'; letterId: string }
  | { kind: 'advertising'; letterId: string }
  | { kind: 'sender'; senderId: string }
  | { kind: 'send'; outgoing: OutgoingLetter }
  | { kind: 'signature' }
  | { kind: 'senderProfile'; onDone: () => void };

/** State and actions of the app. */
export type AppState = {
  ready: boolean;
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
  backgroundSince: number | null;
  load(): Promise<void>;
  refresh(): Promise<void>;
  showToast(message: string): void;
  clearToast(): void;
  openSheet(sheet: SheetState): void;
  closeSheet(): void;
  run<T>(action: (deps: AppDeps) => Promise<T>, successToast?: string | ((result: T) => string | null)): Promise<T | undefined>;
  updateSettings(patch: Partial<Settings>): Promise<void>;
  finishOnboarding(startLetterId?: string | null): Promise<void>;
  createSample(): Promise<string>;
  setPin(pin: string): Promise<boolean>;
  unlockWithPin(pin: string): Promise<boolean>;
  unlockWithBiometrics(): Promise<boolean>;
  handleAppState(state: string): void;
};

/** A store bound to one dependency set. */
export type AppStore = StoreApi<AppState>;

/**
 * Tells whether a lock can be shown at all: lock on, onboarding done, and a PIN or biometrics present.
 * @param s Settings. @param biometrics Biometrics available on the device.
 */
const canLock = (s: Settings, biometrics: boolean): boolean => s.onboardingDone && s.lockEnabled && (Boolean(s.pinHash) || biometrics);

/**
 * Creates the app store for the given dependencies.
 * @param deps Real or test dependencies.
 */
export const createAppStore = (deps: AppDeps): AppStore =>
  createStore<AppState>((set, get) => ({
    ready: false,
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
    backgroundSince: null,

    /** Loads everything at start and decides whether to lock. */
    async load() {
      const biometricsAvailable = await deps.biometrics.isAvailable();
      await get().refresh();
      set({ ready: true, biometricsAvailable, locked: canLock(get().settings, biometricsAvailable) });
    },

    /** Reloads letters, senders, settings, send log and timelines from the database. */
    async refresh() {
      const [letters, senders, settings, sent] = await Promise.all([
        deps.repo.listLetters(), deps.repo.listSenders(), deps.repo.getSettings(), deps.repo.listSentDrafts(),
      ]);
      const events: Record<string, TimelineEvent[]> = {};
      for (const l of letters) events[l.id] = await deps.repo.listEvents(l.id);
      set({ letters, senders, settings, sent, events });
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

    /** Runs a service action, reloads data and shows a success or error message. */
    async run(action, successToast) {
      try {
        const result = await action(deps);
        await get().refresh();
        const msg = typeof successToast === 'function' ? successToast(result) : successToast;
        if (msg) get().showToast(msg);
        return result;
      } catch (e) {
        await get().refresh();
        get().showToast(e instanceof Error ? e.message : 'Etwas ist schiefgelaufen.');
        return undefined;
      }
    },

    /** Stores changed settings. */
    async updateSettings(patch) {
      await deps.repo.saveSettings({ ...(await deps.repo.getSettings()), ...patch });
      await get().refresh();
    },

    /** Marks the onboarding as done; the app then opens on the given letter (sample) or on the start screen. */
    async finishOnboarding(startLetterId = null) {
      set({ startLetterId, locked: false });
      await get().updateSettings({ onboardingDone: true });
    },

    /** Stores the sample letter and returns its id. */
    async createSample() {
      const { letter, sender } = createSampleLetter(deps.clock.now());
      await deps.repo.saveSender(sender);
      await deps.repo.saveLetter(letter);
      await deps.repo.addEvent({ id: deps.ids.next(), letterId: letter.id, date: letter.receivedOn, kind: 'received', text: 'Musterbrief geladen' });
      await get().refresh();
      return letter.id;
    },

    /** Sets a new 4-digit PIN and switches the lock on; returns false for an invalid format. */
    async setPin(pin) {
      if (!isValidPinFormat(pin)) return false;
      const salt = deps.crypto.randomSalt();
      await get().updateSettings({ pinSalt: salt, pinHash: await hashPin(pin, salt, deps.crypto.sha256), lockEnabled: true });
      return true;
    },

    /** Unlocks when the PIN matches the stored hash. */
    async unlockWithPin(pin) {
      const { pinHash, pinSalt } = get().settings;
      if (!pinHash || !pinSalt || !isValidPinFormat(pin)) return false;
      const ok = (await hashPin(pin, pinSalt, deps.crypto.sha256)) === pinHash;
      if (ok) set({ locked: false });
      return ok;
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
        return;
      }
      if (state !== 'active') return;
      const since = get().backgroundSince;
      set({ backgroundSince: null });
      if (since !== null && now - since > RELOCK_AFTER_MS && canLock(get().settings, get().biometricsAvailable)) set({ locked: true, sheet: null });
    },
  }));

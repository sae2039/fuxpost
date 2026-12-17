/** @file types.ts — Core data types of Fuxpost (letters, senders, timeline, settings), shared by all layers. */
import type { AiConnection } from './aiConnection';
import type { Language } from '../i18n/languages';
import type { LetterLayout } from './letterLayouts';
import type { PaperFormat } from './paper';

/** Kind of letter as detected by the analysis (spec E9). */
export type LetterType =
  | 'invoice'
  | 'reminder_notice'
  | 'assessment'
  | 'hearing'
  | 'contract'
  | 'appointment'
  | 'info'
  | 'advertising';

/** What an amount in a letter means (spec H6). */
export type AmountKind = 'to_pay' | 'refund' | 'installment_info' | 'threatened' | 'none';

/** How an amount gets paid (spec H6). */
export type PaymentMethod = 'transfer' | 'direct_debit' | 'already_paid' | 'none';

/** Traffic-light priority of a letter (spec E5). */
export type TrafficLight = 'red' | 'yellow' | 'green';

/** Lifecycle status of a letter (spec H5, E3 offline case). */
export type LetterStatus = 'open' | 'in_progress' | 'done' | 'waiting_for_connection';

/** Reason chosen in the done sheet (spec H5). */
export type DoneReason = 'paid' | 'answered' | 'nothing_to_do' | 'filed';

/** One scanned or imported letter with everything the letter card shows. */
export type Letter = {
  id: string;
  senderId: string;
  title: string;
  letterType: LetterType;
  folder: string;
  receivedOn: string;
  dueDate: string | null;
  dueRelativeDays: number | null;
  dueSource: string | null;
  amountValue: number | null;
  amountCurrency: string;
  amountKind: AmountKind;
  paymentMethod: PaymentMethod;
  amountSource: string | null;
  iban: string | null;
  paymentReference: string | null;
  reference: string | null;
  actionRequired: boolean;
  trafficLightManual: TrafficLight | null;
  status: LetterStatus;
  doneReason: DoneReason | null;
  verified: boolean;
  confidenceDue: number;
  confidenceAmount: number;
  originalText: string;
  todo: string;
  explanation: string;
  /** ISO 639-1 code of the letter's language ("de"). */
  letterLanguage: string;
  /** Explanation and todo in the user's native language; null until explained. */
  explanationNative: string | null;
  todoNative: string | null;
  /** Language of explanationNative / todoNative. */
  nativeLanguage: Language | null;
  isSample: boolean;
  aiAnalyzedAt: string | null;
  privacyModeActive: boolean;
};

/** Sender of letters, learns its default folder (spec A1, A2). */
export type Sender = {
  id: string;
  name: string;
  shortName: string;
  address: string;
  reference: string | null;
  defaultFolder: string | null;
};

/** Kind of an entry in the letter timeline (spec A3). */
type TimelineEventKind = 'received' | 'verified' | 'reminder' | 'reply' | 'done' | 'reopened';

/** One entry in the timeline of a letter (spec A3). */
export type TimelineEvent = {
  id: string;
  letterId: string;
  date: string;
  kind: TimelineEventKind;
  text: string;
};

/** Personal sender data used in letters (spec P1). */
export type Profile = {
  firstName: string;
  lastName: string;
  street: string;
  zip: string;
  place: string;
  /** "Vorname Nachname", composed from the parts (DIN 5008, redaction). */
  name: string;
  /** "PLZ Ort", composed from the parts. */
  city: string;
  email: string;
  phone: string;
};

/** Default reminder offsets (spec H4, P4). */
export type ReminderDefaults = { d7: boolean; d2: boolean; d0: boolean };

/** Where the encrypted backup goes. */
export type BackupProvider = 'google' | 'folder' | 'webdav';

/** State of the automatic encrypted backup; the key salt (hex) belongs to the current backup set. */
export type BackupState = {
  enabled: boolean;
  account: string | null;
  lastBackupAt: string | null;
  lastError: string | null;
  provider: BackupProvider;
  salt: string | null;
  folderUri: string | null;
  webdavUrl: string | null;
  webdavUser: string | null;
  /** Names of the page files this app wrote to the target and the local copy; only these are cleaned up later. */
  pageFiles?: string[];
};

/** Pages of the setup assistant, in order; the stored one is where an interrupted setup continues. */
export type SetupStep = 'name' | 'address' | 'signature' | 'privacy' | 'ai' | 'start';

/** All setup pages in their order. */
export const SETUP_STEPS: readonly SetupStep[] = ['name', 'address', 'signature', 'privacy', 'ai', 'start'];

/** App-wide settings, stored as a single row (spec P1–P6). */
export type Settings = {
  /** True while the user is signed in; false after a fresh install and after signing out. */
  signedIn: boolean;
  /** Page of the setup assistant the user reached last. */
  setupStep: SetupStep;
  onboardingDone: boolean;
  theme: 'light' | 'dark';
  lockEnabled: boolean;
  /** Time of the last touch (ms since 1970); the app locks after five quiet minutes. */
  lastActiveAt: number | null;
  privacyMode: boolean;
  hideAmountsOnLockScreen: boolean;
  pushEnabled: boolean;
  defaultReminders: ReminderDefaults;
  profile: Profile;
  signaturePath: string | null;
  customFolders: string[];
  backup: BackupState;
  /** The user's own AI model; null until connected. The API key is never stored here. */
  aiConnection: AiConnection | null;
  /** True once the user saw the preview of the text that goes to the AI. */
  aiPreviewSeen: boolean;
  /** Message of the last lasting AI failure (key, model, credit …); null after the next success. */
  aiLastError: string | null;
  /** App and native language; null = device language. */
  language: Language | null;
  /** Language of the second explanation of letters; null = the app language. */
  explanationLanguage: Language | null;
  /** Default look of new letters. */
  letterLayout: LetterLayout;
  /** Paper of the letters: A4 or A3, upright or across; remembered for the next letter. */
  paper: PaperFormat;
};

/** Letter content for the editor, the DIN 5008 preview and sending. */
export type DraftContent = { to: string; subject: string; body: string };

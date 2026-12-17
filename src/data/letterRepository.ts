/** @file letterRepository.ts — Reads and writes all local data through the SqlDatabase interface. */
import type { SqlDatabase } from './sqlDatabase';
import { SETUP_STEPS, type Letter, type Sender, type TimelineEvent, type Settings, type Profile } from '../domain/types';
import { normalizeProfile } from '../domain/profile';
import type { LetterLayout } from '../domain/letterLayouts';
import type { DraftContent } from '../domain/types';
import type { PaperFormat } from '../domain/paper';
import type { DraftStyle } from '../domain/draft';
import type { DraftSource } from '../ui/draftSource';

/** One stored page image of a letter. */
export type Page = { id: string; letterId: string; number: number; imagePath: string; ocrConfidence: number };

/** One planned local notification. */
type Reminder = { id: string; letterId: string; at: string; channel: 'push'; notificationId: string };

/** Way an outgoing letter left the app. */
export type SendWay = 'print' | 'pdf' | 'email';

/** An outgoing letter in the send log and the "Gesendet" folder. */
export type SentDraft = { id: string; letterId: string | null; way: SendWay; to: string; subject: string; body: string; sentAt: string; layout: LetterLayout; paper?: PaperFormat; sender?: SentSender };

/** Sender data of a letter as it was when the letter was sent, so the archive can print it again unchanged. Missing in older entries. */
export type SentSender = { profile: Profile; signaturePath: string | null; reference: string | null };

/** A letter in progress that is not sent yet; it survives leaving the editor and restarting the app. */
export type WorkDraft = { id: string; letterId: string | null; content: DraftContent; layout: LetterLayout; source: DraftSource; updatedAt: string; paper?: PaperFormat; style?: DraftStyle };

/** Fields added to letters after the first version, with the value old rows get. */
const LETTER_DEFAULTS: Pick<Letter, 'letterLanguage' | 'explanationNative' | 'todoNative' | 'nativeLanguage'> = {
  letterLanguage: 'de',
  explanationNative: null,
  todoNative: null,
  nativeLanguage: null,
};

/**
 * Parses a stored letter and fills fields that older rows do not have.
 * @param data JSON text of the row.
 */
const parseLetter = (data: string): Letter => ({ ...LETTER_DEFAULTS, ...(JSON.parse(data) as Partial<Letter>) }) as Letter;

/** Settings used before anything is stored. */
export const DEFAULT_SETTINGS: Settings = {
  signedIn: false,
  setupStep: 'name',
  onboardingDone: false,
  theme: 'light',
  lockEnabled: true,
  lastActiveAt: null,
  privacyMode: true,
  hideAmountsOnLockScreen: false,
  pushEnabled: true,
  defaultReminders: { d7: true, d2: true, d0: true },
  profile: normalizeProfile({}),
  signaturePath: null,
  customFolders: [],
  backup: { enabled: false, account: null, lastBackupAt: null, lastError: null, provider: 'google', salt: null, folderUri: null, webdavUrl: null, webdavUser: null },
  aiConnection: null,
  aiPreviewSeen: false,
  aiLastError: null,
  language: null,
  explanationLanguage: null,
  letterLayout: 'din5008',
  paper: { size: 'a4', orientation: 'portrait' },
};

type DataRow = { data: string };
type PageRow = { id: string; letter_id: string; number: number; image_path: string; ocr_confidence: number };
type EventRow = { id: string; letter_id: string; date: string; kind: TimelineEvent['kind']; text: string };
type ReminderRow = { id: string; letter_id: string; at: string; channel: 'push'; notification_id: string };
type DraftRow = { id: string; letter_id: string | null; way: SendWay; recipient: string; subject: string; body: string; sent_at: string; layout: LetterLayout; paper: string | null; sender: string | null };

/**
 * Maps a page row to a Page.
 * @param r Row.
 */
const toPage = (r: PageRow): Page => ({ id: r.id, letterId: r.letter_id, number: r.number, imagePath: r.image_path, ocrConfidence: r.ocr_confidence });

/**
 * Maps a reminder row to a Reminder.
 * @param r Row.
 */
const toReminder = (r: ReminderRow): Reminder => ({ id: r.id, letterId: r.letter_id, at: r.at, channel: r.channel, notificationId: r.notification_id });

/** Repository for letters, senders, timeline, pages, reminders, drafts and settings. */
export class LetterRepository {
  /** @param db Open, migrated database. */
  constructor(private readonly db: SqlDatabase) {}

  /** Inserts or replaces a letter. */
  async saveLetter(l: Letter): Promise<void> {
    await this.db.execute('INSERT OR REPLACE INTO letters (id, sender_id, status, data) VALUES (?, ?, ?, ?)', [l.id, l.senderId, l.status, JSON.stringify(l)]);
  }

  /** Returns a letter or null. */
  async getLetter(id: string): Promise<Letter | null> {
    const rows = await this.db.query<DataRow>('SELECT data FROM letters WHERE id = ?', [id]);
    return rows[0] ? parseLetter(rows[0].data) : null;
  }

  /** Returns all letters. */
  async listLetters(): Promise<Letter[]> {
    const rows = await this.db.query<DataRow>('SELECT data FROM letters ORDER BY rowid');
    return rows.map((r) => parseLetter(r.data));
  }

  /** Deletes a letter together with its pages, events, reminders and replies (sent and unsent). */
  async deleteLetter(id: string): Promise<void> {
    await this.db.transaction(async () => {
      for (const table of ['pages', 'events', 'reminders', 'drafts', 'work_drafts']) await this.db.execute(`DELETE FROM ${table} WHERE letter_id = ?`, [id]);
      await this.db.execute('DELETE FROM letters WHERE id = ?', [id]);
    });
  }

  /** Inserts or replaces a sender. */
  async saveSender(s: Sender): Promise<void> {
    await this.db.execute('INSERT OR REPLACE INTO senders (id, name, data) VALUES (?, ?, ?)', [s.id, s.name, JSON.stringify(s)]);
  }

  /** Returns a sender or null. */
  async getSender(id: string): Promise<Sender | null> {
    const rows = await this.db.query<DataRow>('SELECT data FROM senders WHERE id = ?', [id]);
    return rows[0] ? (JSON.parse(rows[0].data) as Sender) : null;
  }

  /** Finds a sender by exact name (case-insensitive). */
  async findSenderByName(name: string): Promise<Sender | null> {
    const rows = await this.db.query<DataRow>('SELECT data FROM senders WHERE lower(name) = lower(?)', [name.trim()]);
    return rows[0] ? (JSON.parse(rows[0].data) as Sender) : null;
  }

  /** Deletes a sender (used for the placeholder of an offline scan once it is no longer needed). */
  async deleteSender(id: string): Promise<void> {
    await this.db.execute('DELETE FROM senders WHERE id = ?', [id]);
  }

  /** Returns all senders. */
  async listSenders(): Promise<Sender[]> {
    const rows = await this.db.query<DataRow>('SELECT data FROM senders ORDER BY rowid');
    return rows.map((r) => JSON.parse(r.data) as Sender);
  }

  /** Appends a timeline event. */
  async addEvent(e: TimelineEvent): Promise<void> {
    await this.db.execute('INSERT INTO events (id, letter_id, date, kind, text) VALUES (?, ?, ?, ?, ?)', [e.id, e.letterId, e.date, e.kind, e.text]);
  }

  /** Returns the timeline of a letter in insertion order. */
  async listEvents(letterId: string): Promise<TimelineEvent[]> {
    const rows = await this.db.query<EventRow>('SELECT id, letter_id, date, kind, text FROM events WHERE letter_id = ? ORDER BY seq', [letterId]);
    return rows.map((r) => ({ id: r.id, letterId: r.letter_id, date: r.date, kind: r.kind, text: r.text }));
  }

  /** Returns the timelines of all letters in insertion order (for the backup). */
  async listAllEvents(): Promise<TimelineEvent[]> {
    const rows = await this.db.query<EventRow>('SELECT id, letter_id, date, kind, text FROM events ORDER BY seq');
    return rows.map((r) => ({ id: r.id, letterId: r.letter_id, date: r.date, kind: r.kind, text: r.text }));
  }

  /** Stores a page image reference. */
  async savePage(p: Page): Promise<void> {
    await this.db.execute('INSERT OR REPLACE INTO pages (id, letter_id, number, image_path, ocr_confidence) VALUES (?, ?, ?, ?, ?)', [p.id, p.letterId, p.number, p.imagePath, p.ocrConfidence]);
  }

  /** Returns the pages of a letter in page order. */
  async listPages(letterId: string): Promise<Page[]> {
    const rows = await this.db.query<PageRow>('SELECT * FROM pages WHERE letter_id = ? ORDER BY number', [letterId]);
    return rows.map(toPage);
  }

  /** Returns all pages of all letters. */
  async listAllPages(): Promise<Page[]> {
    return (await this.db.query<PageRow>('SELECT * FROM pages')).map(toPage);
  }

  /** Stores a planned reminder. */
  async saveReminder(r: Reminder): Promise<void> {
    await this.db.execute('INSERT OR REPLACE INTO reminders (id, letter_id, at, channel, notification_id) VALUES (?, ?, ?, ?, ?)', [r.id, r.letterId, r.at, r.channel, r.notificationId]);
  }

  /** Returns the reminders of a letter in time order. */
  async listReminders(letterId: string): Promise<Reminder[]> {
    return (await this.db.query<ReminderRow>('SELECT * FROM reminders WHERE letter_id = ? ORDER BY at', [letterId])).map(toReminder);
  }

  /** Returns all reminders. */
  async listAllReminders(): Promise<Reminder[]> {
    return (await this.db.query<ReminderRow>('SELECT * FROM reminders ORDER BY at')).map(toReminder);
  }

  /** Deletes the reminder rows of a letter. */
  async deleteReminders(letterId: string): Promise<void> {
    await this.db.execute('DELETE FROM reminders WHERE letter_id = ?', [letterId]);
  }

  /** Stores an outgoing letter in the send log. */
  async saveSentDraft(d: SentDraft): Promise<void> {
    await this.db.execute('INSERT OR REPLACE INTO drafts (id, letter_id, way, recipient, subject, body, sent_at, layout, paper, sender) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)', [d.id, d.letterId, d.way, d.to, d.subject, d.body, d.sentAt, d.layout ?? 'din5008', d.paper ? JSON.stringify(d.paper) : null, d.sender ? JSON.stringify(d.sender) : null]);
  }

  /** Returns the send log, newest first. */
  async listSentDrafts(): Promise<SentDraft[]> {
    const rows = await this.db.query<DraftRow>('SELECT * FROM drafts ORDER BY sent_at DESC');
    return rows.map((r) => ({ id: r.id, letterId: r.letter_id, way: r.way, to: r.recipient, subject: r.subject, body: r.body, sentAt: r.sent_at, layout: r.layout ?? 'din5008', ...(r.paper ? { paper: JSON.parse(r.paper) as PaperFormat } : {}), ...(r.sender ? { sender: JSON.parse(r.sender) as SentSender } : {}) }));
  }

  /** Runs several writes as one: all happen or none. */
  async transaction(fn: () => Promise<void>): Promise<void> {
    await this.db.transaction(fn);
  }

  /** True when the letter has replies, sent or in progress. */
  async hasReplies(letterId: string): Promise<boolean> {
    return (await this.listSentDrafts()).some((d) => d.letterId === letterId) || (await this.listWorkDrafts()).some((d) => d.letterId === letterId);
  }

  /** Deletes one entry of the send log. */
  async deleteSentDraft(id: string): Promise<void> {
    await this.db.execute('DELETE FROM drafts WHERE id = ?', [id]);
  }

  /** Inserts or replaces a work draft. */
  async saveWorkDraft(d: WorkDraft): Promise<void> {
    await this.db.execute('INSERT OR REPLACE INTO work_drafts (id, letter_id, data) VALUES (?, ?, ?)', [d.id, d.letterId, JSON.stringify(d)]);
  }

  /** Returns a work draft or null. */
  async getWorkDraft(id: string): Promise<WorkDraft | null> {
    const rows = await this.db.query<DataRow>('SELECT data FROM work_drafts WHERE id = ?', [id]);
    return rows[0] ? (JSON.parse(rows[0].data) as WorkDraft) : null;
  }

  /** Returns all work drafts, most recently changed first. */
  async listWorkDrafts(): Promise<WorkDraft[]> {
    const rows = await this.db.query<DataRow>('SELECT data FROM work_drafts');
    return rows.map((r) => JSON.parse(r.data) as WorkDraft).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }

  /** Deletes a work draft. */
  async deleteWorkDraft(id: string): Promise<void> {
    await this.db.execute('DELETE FROM work_drafts WHERE id = ?', [id]);
  }

  /** Returns the settings, filled up with defaults for missing fields. */
  async getSettings(): Promise<Settings> {
    const rows = await this.db.query<DataRow>('SELECT data FROM settings WHERE id = 1');
    if (!rows[0]) return structuredClone(DEFAULT_SETTINGS);
    const stored = JSON.parse(rows[0].data) as Partial<Settings>;
    const defaults = structuredClone(DEFAULT_SETTINGS);
    const setupStep = SETUP_STEPS.find((s) => s === stored.setupStep) ?? defaults.setupStep;
    return { ...defaults, ...stored, setupStep, profile: normalizeProfile(stored.profile ?? {}), backup: { ...defaults.backup, ...stored.backup } };
  }

  /** Stores the settings. */
  async saveSettings(s: Settings): Promise<void> {
    await this.db.execute('INSERT OR REPLACE INTO settings (id, data) VALUES (1, ?)', [JSON.stringify(s)]);
  }

  /** Deletes every row of every table. */
  async wipeAll(): Promise<void> {
    await this.db.transaction(() => this.deleteAllRows());
  }

  /** Replaces all data in one transaction: the rows are deleted and then written by fn; if fn fails, nothing changes. */
  async replaceAll(fn: () => Promise<void>): Promise<void> {
    await this.db.transaction(async () => {
      await this.deleteAllRows();
      await fn();
    });
  }

  /** Deletes the rows of every table (the caller holds the transaction). */
  private async deleteAllRows(): Promise<void> {
    for (const table of ['letters', 'pages', 'senders', 'events', 'reminders', 'drafts', 'work_drafts', 'settings']) await this.db.execute(`DELETE FROM ${table}`);
  }
}

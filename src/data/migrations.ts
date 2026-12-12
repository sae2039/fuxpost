/** @file migrations.ts — Creates the local database tables (letters, pages, senders, events, reminders, drafts, settings). */
import type { SqlDatabase } from './sqlDatabase';

const STATEMENTS = [
  'CREATE TABLE IF NOT EXISTS letters (id TEXT PRIMARY KEY, sender_id TEXT NOT NULL, status TEXT NOT NULL, data TEXT NOT NULL)',
  'CREATE TABLE IF NOT EXISTS pages (id TEXT PRIMARY KEY, letter_id TEXT NOT NULL, number INTEGER NOT NULL, image_path TEXT NOT NULL, ocr_confidence REAL NOT NULL)',
  'CREATE TABLE IF NOT EXISTS senders (id TEXT PRIMARY KEY, name TEXT NOT NULL, data TEXT NOT NULL)',
  'CREATE TABLE IF NOT EXISTS events (seq INTEGER PRIMARY KEY AUTOINCREMENT, id TEXT NOT NULL, letter_id TEXT NOT NULL, date TEXT NOT NULL, kind TEXT NOT NULL, text TEXT NOT NULL)',
  'CREATE TABLE IF NOT EXISTS reminders (id TEXT PRIMARY KEY, letter_id TEXT NOT NULL, at TEXT NOT NULL, channel TEXT NOT NULL, notification_id TEXT NOT NULL)',
  'CREATE TABLE IF NOT EXISTS drafts (id TEXT PRIMARY KEY, letter_id TEXT, way TEXT NOT NULL, recipient TEXT NOT NULL, subject TEXT NOT NULL, body TEXT NOT NULL, sent_at TEXT NOT NULL)',
  'CREATE TABLE IF NOT EXISTS settings (id INTEGER PRIMARY KEY CHECK (id = 1), data TEXT NOT NULL)',
  'CREATE INDEX IF NOT EXISTS idx_pages_letter ON pages (letter_id)',
  'CREATE INDEX IF NOT EXISTS idx_events_letter ON events (letter_id)',
  'CREATE INDEX IF NOT EXISTS idx_reminders_letter ON reminders (letter_id)',
];

/**
 * Creates all tables and indexes if they do not exist yet.
 * @param db Open database.
 */
export const migrate = async (db: SqlDatabase): Promise<void> => {
  for (const sql of STATEMENTS) await db.execute(sql);
};

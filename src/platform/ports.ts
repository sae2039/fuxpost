/** @file ports.ts — Interfaces to device features (scanner, OCR, notifications, …) so services stay testable without native modules. */

/** Document camera with edge detection; returns the image paths of the captured pages. */
export type ScannerPort = { scan(): Promise<string[]> };

/** File and gallery import; returns image paths (PDF pages already rendered) or null when cancelled. */
export type DocumentPickerPort = {
  pickPdf(): Promise<string[] | null>;
  pickImage(): Promise<string[] | null>;
};

/** On-device text recognition of one page image. */
export type OcrPort = { recognize(imagePath: string): Promise<{ text: string; confidence: number }> };

/** Local notifications that work offline and after reboot. */
export type NotificationPort = {
  requestPermission(): Promise<boolean>;
  schedule(at: Date, title: string, body: string, letterId: string): Promise<string>;
  cancel(notificationId: string): Promise<void>;
};

/** Face ID / fingerprint / device credential. */
export type BiometricsPort = { isAvailable(): Promise<boolean>; authenticate(): Promise<boolean> };

/** Printing, PDF creation, sharing and mail composing. */
export type DocumentOutputPort = {
  printHtml(html: string): Promise<void>;
  htmlToPdf(html: string): Promise<string>;
  share(path: string): Promise<void>;
  email(to: string | null, subject: string, attachmentPath: string): Promise<void>;
};

/** Local files: page images, PDFs and restored backup images. */
export type FilePort = {
  delete(path: string): Promise<void>;
  /** Copies a scanned or imported image from the cache into permanent app storage and returns the new path. */
  persist(path: string): Promise<string>;
  read(path: string): Promise<Uint8Array>;
  /** Writes bytes as a new file in permanent app storage and returns its path. */
  write(name: string, data: Uint8Array): Promise<string>;
};

/** Thrown when the user closes the Google sign-in. */
export class SignInCancelled extends Error {
  /** Creates the error with a user-facing message. */
  constructor() {
    super('Anmeldung bei Google abgebrochen.');
    this.name = 'SignInCancelled';
  }
}

/** Private cloud folder for encrypted backup files (Google Drive app folder, invisible in Drive). */
export type BackupCloudPort = {
  /** Signs in (with UI if needed) and returns the account e-mail; throws SignInCancelled. */
  signIn(): Promise<string>;
  signOut(): Promise<void>;
  list(): Promise<string[]>;
  /** Creates or replaces a file. */
  upload(name: string, data: Uint8Array): Promise<void>;
  download(name: string): Promise<Uint8Array | null>;
  remove(name: string): Promise<void>;
};

/** Backup key in the Keychain / Keystore; the recovery code itself is never stored. */
export type BackupKeyPort = { get(): Promise<Uint8Array | null>; set(key: Uint8Array): Promise<void>; clear(): Promise<void> };

/** Connectivity state. */
export type NetworkPort = { isOnline(): Promise<boolean>; onOnline(cb: () => void): () => void };

/** The user's own AI model; returns raw JSON that still has to be validated; throws AiError. */
export type AiClient = { analyze(redactedText: string): Promise<unknown> };

/** API key of the user's AI connection in the Keychain / Keystore; never in the database or the backup. */
export type AiKeyPort = { get(): Promise<string | null>; set(key: string): Promise<void>; clear(): Promise<void> };

/** Secure storage of the database key (Keychain / Keystore). */
export type KeyStorePort = { getOrCreateDbKey(): Promise<string> };

/** Hashing and random values. */
export type CryptoPort = { sha256(s: string): Promise<string>; randomSalt(): string; randomBytes(length: number): Uint8Array };

/** Current time, injectable for tests. */
export type Clock = { now(): Date };

/** Unique id source. */
export type IdGenerator = { next(): string };

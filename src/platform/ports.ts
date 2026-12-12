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

/** Local file deletion (page images, PDFs). */
export type FilePort = { delete(path: string): Promise<void> };

/** Connectivity state. */
export type NetworkPort = { isOnline(): Promise<boolean>; onOnline(cb: () => void): () => void };

/** Client of the stateless analysis proxy; returns raw JSON that still has to be validated. */
export type AiClient = { analyze(redactedText: string): Promise<unknown> };

/** Secure storage of the database key (Keychain / Keystore). */
export type KeyStorePort = { getOrCreateDbKey(): Promise<string> };

/** Hashing and random values. */
export type CryptoPort = { sha256(s: string): Promise<string>; randomSalt(): string };

/** Current time, injectable for tests. */
export type Clock = { now(): Date };

/** Unique id source. */
export type IdGenerator = { next(): string };

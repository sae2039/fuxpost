/** @file ports.ts — Interfaces to device features (scanner, OCR, notifications, …) so services stay testable without native modules. */
import { UserError } from '../domain/userError';
import type { ComponentType } from 'react';
import type { AiTask } from '../domain/aiTasks';
import type { BackupProvider } from '../domain/types';
import type { PaperFormat } from '../domain/paper';

/** Document camera with edge detection; returns the image paths of the captured pages. */
export type ScannerPort = { scan(): Promise<string[]> };

/** File and gallery import; returns image paths (PDF pages already rendered) or null when cancelled. */
export type DocumentPickerPort = {
  pickPdf(): Promise<string[] | null>;
  pickImage(): Promise<string[] | null>;
  /** Picks an exported backup file (.fxb) and returns its name and bytes, or null when cancelled. */
  pickBackupFile(): Promise<{ name: string; bytes: Uint8Array } | null>;
  /** Lets the user pick a folder for one save (PDF or backup file) without keeping any permission; null when cancelled. */
  pickSaveFolder(): Promise<string | null>;
  /** Lets the user pick a sync folder once (Android); returns its persistent URI, or null when cancelled. */
  pickBackupFolder(): Promise<string | null>;
  /** True where the phone can keep a backup copy in the public folder Documents/FuxPost (Android). */
  publicFolderSupported: boolean;
  /** Asks once for access to the public backup folder; true when granted. */
  grantPublicBackupFolder(): Promise<boolean>;
  /** True when access to the public backup folder was granted. */
  hasPublicBackupFolder(): Promise<boolean>;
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
export type BiometricsPort = { isAvailable(): Promise<boolean>; authenticate(prompt: string): Promise<boolean> };

/** Printing, PDF creation, sharing and mail composing. */
export type DocumentOutputPort = {
  /** Opens the print dialog; the paper sets the sheet (the system default is US Letter). */
  printHtml(html: string, paper: PaperFormat): Promise<void>;
  /** Renders the HTML to a PDF page of the given paper. */
  htmlToPdf(html: string, paper: PaperFormat): Promise<string>;
  /** Opens the share sheet for a file; the type defaults to PDF. */
  share(path: string, mime?: string): Promise<void>;
  /** Names of the files in a folder the user picked. */
  listFolder(dirUri: string): Promise<string[]>;
  /** Copies any file into a folder the user picked under the given name (the folder keeps existing files). */
  saveFile(dirUri: string, name: string, path: string, mime: string): Promise<void>;
  /** Copies a PDF file into a folder the user picked (Android folder access) under the given name. */
  savePdf(dirUri: string, name: string, pdfPath: string): Promise<void>;
  /** Puts text on the clipboard. */
  copyText(text: string): Promise<void>;
  /** Writes an SVG file and opens the share sheet so it can be saved (name without extension). */
  saveSvg(name: string, svg: string): Promise<void>;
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
  /** Writes bytes exactly as given (no device key, no suffix), for files that leave the phone such as the exported backup; returns the path. */
  writeRaw(name: string, data: Uint8Array): Promise<string>;
  /** A path a picture view or the print dialog can open: the file itself, or a temporary readable copy of an encrypted file. */
  view(path: string): Promise<string>;
  /** Removes all temporary readable copies (called when the app locks). */
  clearViews(): Promise<void>;
};

/** Thrown when the user closes the Google sign-in. */
export class SignInCancelled extends UserError {
  /** Creates the error with a user-facing message. */
  constructor() {
    super('error.signInCancelled');
    this.name = 'SignInCancelled';
  }
}

/** Where the backup goes; folder and WebDAV carry their target, the WebDAV password is only used in memory. */
export type ProviderConfig = {
  provider: BackupProvider;
  folderUri?: string | null;
  webdavUrl?: string | null;
  webdavUser?: string | null;
  webdavPassword?: string | null;
};

/** Private cloud folder for encrypted backup files (Google Drive app folder, a sync folder or a WebDAV folder). */
export type BackupCloudPort = {
  /** Signs in (with UI if needed) and returns the account e-mail; throws SignInCancelled. */
  signIn(): Promise<string>;
  signOut(): Promise<void>;
  /** First and last name Google gave at the last sign-in; null when there is none (other providers, not signed in). */
  signedInName(): { firstName: string; lastName: string } | null;
  list(): Promise<string[]>;
  /** Creates or replaces a file. */
  upload(name: string, data: Uint8Array): Promise<void>;
  download(name: string): Promise<Uint8Array | null>;
  remove(name: string): Promise<void>;
};

/** The cloud port of the app: forwards to the provider chosen with use(). */
export type SwitchableCloud = BackupCloudPort & { use(config: ProviderConfig): void };

/** The local account (no server): e-mail, how the user signs in and the scrypt hash of the password (null for Google). */
export type StoredAccount = { email: string; provider: 'email' | 'google'; hash: string | null; salt: string | null };

/** The local account in the Keychain / Keystore. */
export type AccountStorePort = { get(): Promise<StoredAccount | null>; set(account: StoredAccount): Promise<void>; clear(): Promise<void> };

/** WebDAV password of the backup in the Keychain / Keystore; never in the database or the backup. */
export type BackupCredentialPort = { getWebDavPassword(): Promise<string | null>; setWebDavPassword(password: string): Promise<void>; clear(): Promise<void> };

/** Backup key in the Keychain / Keystore; the backup password itself is never stored. */
export type BackupKeyPort = { get(): Promise<Uint8Array | null>; set(key: Uint8Array): Promise<void>; clear(): Promise<void> };

/** Connectivity state. */
export type NetworkPort = { isOnline(): Promise<boolean>; onOnline(cb: () => void): () => void };

/** The user's own AI model; returns raw JSON for a task that still has to be validated; throws AiError. */
export type AiClient = { generateJson(task: AiTask): Promise<unknown> };

/** An eSCL scanner found in the own Wi-Fi. */
export type FoundScanner = { host: string; name: string };

/** Scanners in the local network (eSCL / AirScan); scan returns the path of the stored page image. */
export type NetworkScannerPort = { discover(): Promise<FoundScanner[]>; scan(host: string): Promise<string> };

/** Live camera view in the app's own look; onReady hands over the shutter, which returns the photo path. */
export type CameraPort = {
  requestPermission(): Promise<boolean>;
  View: ComponentType<{ onReady: (capture: () => Promise<string>) => void }>;
};

/** API key of the user's AI connection in the Keychain / Keystore; never in the database or the backup. */
export type AiKeyPort = { get(): Promise<string | null>; set(key: string): Promise<void>; clear(): Promise<void> };


/** Folder in the app storage that holds a local copy of the encrypted backup files and survives a reinstall through the system backup. */
export type MirrorPort = {
  write(name: string, data: Uint8Array): Promise<void>;
  read(name: string): Promise<Uint8Array | null>;
  list(): Promise<string[]>;
  remove(name: string): Promise<void>;
  clear(): Promise<void>;
  /** Last change of a file in milliseconds since epoch, or null when unknown; lets two mirrors tell which copy is newer. */
  modifiedAt?(name: string): Promise<number | null>;
  /** Copies every file of the private folder into the public folder and checks the copy; only the combined mirror has it. */
  copyToSecondary?(): Promise<void>;
};

/** Hashing and random values. */
export type CryptoPort = { sha256(s: string): Promise<string>; randomSalt(): string; randomBytes(length: number): Uint8Array };

/** Current time, injectable for tests. */
export type Clock = { now(): Date };

/** Unique id source. */
export type IdGenerator = { next(): string };

/** Database key in the Keychain / Keystore (hex string). */
export type KeyStorePort = { getOrCreateDbKey(): Promise<string> };

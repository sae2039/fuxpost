/** @file fakes.ts — In-memory stand-ins for every device port, used by tests and the test dependency set. */
import { createElement, useEffect } from 'react';
import { View } from 'react-native';
import type {
  ScannerPort, DocumentPickerPort, OcrPort, NotificationPort, BiometricsPort, DocumentOutputPort,
  FilePort, NetworkPort, AiClient, AiKeyPort, CryptoPort, Clock, IdGenerator, BackupCloudPort, BackupKeyPort,
  NetworkScannerPort, FoundScanner, CameraPort, SwitchableCloud, ProviderConfig, AccountStorePort, StoredAccount, BackupCredentialPort, MirrorPort,
} from './ports';
import { SignInCancelled } from './ports';
import type { AiTask } from '../domain/aiTasks';
import type { PaperFormat } from '../domain/paper';

/** Scanner that returns preset page paths. */
export class FakeScanner implements ScannerPort {
  pages: string[] = ['file://page1.jpg', 'file://page2.jpg'];
  /** Returns the preset pages. */
  async scan(): Promise<string[]> { return this.pages; }
}

/** Picker that returns preset paths or null. */
export class FakeDocumentPicker implements DocumentPickerPort {
  result: string[] | null = ['file://import1.jpg'];
  backupFile: { name: string; bytes: Uint8Array } | null = null;
  backupFolder: string | null = 'content://sync-folder';
  saveFolder: string | null = 'content://save-folder';
  publicFolderSupported = false;
  publicFolderGranted = false;
  /** Pretends the user granted the public folder. */
  async grantPublicBackupFolder(): Promise<boolean> { this.publicFolderGranted = true; return true; }
  /** Returns whether the public folder was granted. */
  async hasPublicBackupFolder(): Promise<boolean> { return this.publicFolderGranted; }
  /** Returns the preset backup file. */
  async pickBackupFile(): Promise<{ name: string; bytes: Uint8Array } | null> { return this.backupFile; }
  /** Returns the preset save folder. */
  async pickSaveFolder(): Promise<string | null> { return this.saveFolder; }
  /** Returns the preset folder. */
  async pickBackupFolder(): Promise<string | null> { return this.backupFolder; }
  /** Returns the preset PDF pages. */
  async pickPdf(): Promise<string[] | null> { return this.result; }
  /** Returns the preset gallery image. */
  async pickImage(): Promise<string[] | null> { return this.result; }
}

/** OCR that returns a preset text and confidence for every page. */
export class FakeOcr implements OcrPort {
  text = 'Brieftext';
  confidence = 0.95;
  /** Returns the preset recognition result. */
  async recognize(): Promise<{ text: string; confidence: number }> { return { text: this.text, confidence: this.confidence }; }
}

/** Notification scheduler that records scheduled and cancelled notifications. */
export class FakeNotifications implements NotificationPort {
  granted = true;
  scheduled: { id: string; at: Date; title: string; body: string; letterId: string }[] = [];
  cancelled: string[] = [];
  private counter = 0;
  /** Returns the preset permission answer. */
  async requestPermission(): Promise<boolean> { return this.granted; }
  /** Records a notification and returns its id. */
  async schedule(at: Date, title: string, body: string, letterId: string): Promise<string> {
    this.counter += 1;
    const id = `n${this.counter}`;
    this.scheduled.push({ id, at, title, body, letterId });
    return id;
  }
  /** Records the cancellation and removes the notification. */
  async cancel(id: string): Promise<void> {
    this.cancelled.push(id);
    this.scheduled = this.scheduled.filter((n) => n.id !== id);
  }
}

/** Biometrics with preset availability and result. */
export class FakeBiometrics implements BiometricsPort {
  available = true;
  succeeds = false;
  /** How often the system prompt was asked for. */
  calls = 0;
  /** Texts the system prompt was asked to show. */
  prompts: string[] = [];
  /** Returns the preset availability. */
  async isAvailable(): Promise<boolean> { return this.available; }
  /** Returns the preset authentication result. */
  async authenticate(prompt: string): Promise<boolean> { this.calls += 1; this.prompts.push(prompt); return this.succeeds; }
}

/** Output port that records print, PDF, share and mail calls. */
export class FakeDocumentOutput implements DocumentOutputPort {
  calls: { kind: 'print' | 'pdf' | 'share' | 'email' | 'copy' | 'svg'; arg: string }[] = [];
  /** Paper of every print and PDF call, in order. */
  papers: PaperFormat[] = [];
  /** Records a print. */
  async printHtml(html: string, paper: PaperFormat): Promise<void> { this.calls.push({ kind: 'print', arg: html }); this.papers.push(paper); }
  /** Records a PDF creation and returns a fake path. */
  async htmlToPdf(html: string, paper: PaperFormat): Promise<string> { this.calls.push({ kind: 'pdf', arg: html }); this.papers.push(paper); return 'file://letter.pdf'; }
  /** Records a share. */
  async share(path: string, mime?: string): Promise<void> { this.calls.push({ kind: 'share', arg: path }); this.shareTypes.push(mime ?? 'application/pdf'); }
  /** Type of every share call, in order. */
  shareTypes: string[] = [];
  /** File names per folder (existing ones preset by tests; saveFile adds to them). */
  folderFiles: Record<string, string[]> = {};
  /** Files saved into folders, in order. */
  savedFiles: { dirUri: string; name: string; path: string; mime: string }[] = [];
  /** Names in the folder. */
  async listFolder(dirUri: string): Promise<string[]> { return [...(this.folderFiles[dirUri] ?? [])]; }
  /** Records a file save and remembers the name in the folder. */
  async saveFile(dirUri: string, name: string, path: string, mime: string): Promise<void> { this.savedFiles.push({ dirUri, name, path, mime }); this.folderFiles[dirUri] = [...(this.folderFiles[dirUri] ?? []), name]; }
  /** Folder saves of PDFs, in order. */
  saved: { dirUri: string; name: string; pdfPath: string }[] = [];
  /** Records the save into a folder. */
  async savePdf(dirUri: string, name: string, pdfPath: string): Promise<void> { this.saved.push({ dirUri, name, pdfPath }); }
  /** Records a clipboard copy. */
  async copyText(text: string): Promise<void> { this.calls.push({ kind: 'copy', arg: text }); }
  /** Records a saved SVG as name|svg. */
  async saveSvg(name: string, svg: string): Promise<void> { this.calls.push({ kind: 'svg', arg: `${name}|${svg}` }); }
  /** Records a mail. */
  async email(_to: string | null, subject: string, attachmentPath: string): Promise<void> { this.calls.push({ kind: 'email', arg: `${subject}|${attachmentPath}` }); }
}

/** File port in memory: unknown paths read as their own name, written files land under file://store/. */
export class FakeFiles implements FilePort {
  deleted: string[] = [];
  persisted: string[] = [];
  contents = new Map<string, Uint8Array>();
  missing = new Set<string>();
  /** Records the deletion. */
  async delete(path: string): Promise<void> { this.deleted.push(path); this.contents.delete(path); }
  /** Records the copy and keeps the path, so tests see the original paths. */
  async persist(path: string): Promise<string> { this.persisted.push(path); return path; }
  /** Returns stored bytes, or the path as bytes; throws for paths marked missing. */
  async read(path: string): Promise<Uint8Array> {
    if (this.missing.has(path)) throw new Error(`Datei fehlt: ${path}`);
    return this.contents.get(path) ?? new TextEncoder().encode(`bild:${path}`);
  }
  /** Stores the bytes and returns their path. */
  async write(name: string, data: Uint8Array): Promise<string> {
    const path = `file://store/${name}`;
    this.contents.set(path, data);
    return path;
  }
  /** Stores the bytes unchanged under file://export/. */
  async writeRaw(name: string, data: Uint8Array): Promise<string> {
    const path = `file://export/${name}`;
    this.contents.set(path, data);
    return path;
  }
  /** Plain files are viewed as they are. */
  async view(path: string): Promise<string> { return path; }
  viewsCleared = 0;
  /** Counts the clearing. */
  async clearViews(): Promise<void> { this.viewsCleared += 1; }
}

/** Google Drive app folder in memory, with a switchable sign-in and failure. */
export class FakeBackupCloud implements SwitchableCloud {
  account = 'ali@example.com';
  givenName = 'Ali';
  familyName = 'Eskandary';
  used: ProviderConfig | null = null;
  /** Records the chosen provider. */
  use(config: ProviderConfig): void { this.used = config; }
  cancelSignIn = false;
  error: Error | null = null;
  signedIn = false;
  files = new Map<string, Uint8Array>();
  uploads: string[] = [];
  /** Signs in unless cancelled. */
  async signIn(): Promise<string> {
    if (this.cancelSignIn) throw new SignInCancelled();
    this.signedIn = true;
    return this.account;
  }
  /** Signs out. */
  async signOut(): Promise<void> { this.signedIn = false; }
  /** The preset Google name; null when both parts are empty. */
  signedInName(): { firstName: string; lastName: string } | null {
    return this.givenName || this.familyName ? { firstName: this.givenName, lastName: this.familyName } : null;
  }
  /** Lists the file names. */
  async list(): Promise<string[]> { this.fail(); return [...this.files.keys()]; }
  /** Stores a file and records the upload. */
  async upload(name: string, data: Uint8Array): Promise<void> { this.fail(); this.files.set(name, data); this.uploads.push(name); }
  /** Returns a file or null. */
  async download(name: string): Promise<Uint8Array | null> { this.fail(); return this.files.get(name) ?? null; }
  /** Deletes a file. */
  async remove(name: string): Promise<void> { this.files.delete(name); }
  /** Throws the preset error. */
  private fail(): void { if (this.error) throw this.error; }
}

/** Local account in memory. */
export class FakeAccountStore implements AccountStorePort {
  account: StoredAccount | null = null;
  /** Returns the account. */
  async get(): Promise<StoredAccount | null> { return this.account; }
  /** Stores the account. */
  async set(account: StoredAccount): Promise<void> { this.account = account; }
  /** Removes the account. */
  async clear(): Promise<void> { this.account = null; }
}

/** WebDAV password store in memory. */
export class FakeBackupCredentials implements BackupCredentialPort {
  webdavPassword: string | null = null;
  /** Returns the password. */
  async getWebDavPassword(): Promise<string | null> { return this.webdavPassword; }
  /** Stores the password. */
  async setWebDavPassword(password: string): Promise<void> { this.webdavPassword = password; }
  /** Removes the password. */
  async clear(): Promise<void> { this.webdavPassword = null; }
}

/** Backup key store in memory. */
export class FakeBackupKey implements BackupKeyPort {
  key: Uint8Array | null = null;
  /** Returns the key. */
  async get(): Promise<Uint8Array | null> { return this.key; }
  /** Stores the key. */
  async set(key: Uint8Array): Promise<void> { this.key = key; }
  /** Removes the key. */
  async clear(): Promise<void> { this.key = null; }
}

/** Local mirror folder in memory. */
export class FakeMirror implements MirrorPort {
  files = new Map<string, Uint8Array>();
  /** Modification times (ms) a test sets by hand; missing = unknown. */
  times = new Map<string, number>();
  /** Returns the preset modification time or null. */
  async modifiedAt(name: string): Promise<number | null> { return this.times.get(name) ?? null; }
  /** Stores a file. */
  async write(name: string, data: Uint8Array): Promise<void> { this.files.set(name, data); }
  /** Returns a file or null. */
  async read(name: string): Promise<Uint8Array | null> { return this.files.get(name) ?? null; }
  /** Lists the file names. */
  async list(): Promise<string[]> { return [...this.files.keys()]; }
  /** Deletes one file. */
  async remove(name: string): Promise<void> { this.files.delete(name); }
  /** Deletes all files. */
  async clear(): Promise<void> { this.files.clear(); }
}

/** Network with a switchable online state; going online notifies listeners. */
export class FakeNetwork implements NetworkPort {
  online = true;
  private listeners: (() => void)[] = [];
  /** Returns the preset state. */
  async isOnline(): Promise<boolean> { return this.online; }
  /** Registers a listener and returns its remover. */
  onOnline(cb: () => void): () => void {
    this.listeners.push(cb);
    return () => { this.listeners = this.listeners.filter((l) => l !== cb); };
  }
}

/** AI client that returns a preset answer (or throws) and records what it received. */
export class FakeAiClient implements AiClient {
  response: unknown = {};
  /** Answers per task name; they win over response. */
  responses: Partial<Record<AiTask['name'], unknown>> = {};
  error: Error | null = null;
  /** While set, every call waits for it (tests hold an answer back to look at the waiting state). */
  hold: Promise<void> | null = null;
  received: string[] = [];
  tasks: AiTask[] = [];
  /** Records the task and returns the preset answer. */
  async generateJson(task: AiTask): Promise<unknown> {
    this.tasks.push(task);
    this.received.push(task.user);
    if (this.hold) await this.hold;
    if (this.error) throw this.error;
    return task.name in this.responses ? this.responses[task.name] : this.response;
  }
}

/** Network scanner with a preset list; every scan returns a new page path or the preset error. */
export class FakeNetworkScanner implements NetworkScannerPort {
  found: FoundScanner[] = [{ host: '192.168.1.50', name: 'HP DeskJet 2600 series' }];
  error: Error | null = null;
  scanned: string[] = [];
  private counter = 0;
  /** Returns the preset scanners. */
  async discover(): Promise<FoundScanner[]> { return this.found; }
  /** Records the host and returns a page path. */
  async scan(host: string): Promise<string> {
    this.scanned.push(host);
    if (this.error) throw this.error;
    this.counter += 1;
    return `file://net-${this.counter}.jpg`;
  }
}

/** Camera without hardware: the view is a plain element, every capture returns a new photo path. */
export class FakeCamera implements CameraPort {
  granted = true;
  private counter = 0;
  /** Returns the preset permission answer. */
  async requestPermission(): Promise<boolean> { return this.granted; }
  /** Plain view that hands over a capture function. */
  View = ({ onReady }: { onReady: (capture: () => Promise<string>) => void }) => {
    useEffect(() => { onReady(async () => { this.counter += 1; return `file://cam-${this.counter}.jpg`; }); }, []);
    return createElement(View, { testID: 'camera-view' });
  };
}

/** AI key store in memory. */
export class FakeAiKey implements AiKeyPort {
  value: string | null = null;
  /** Returns the stored key. */
  async get(): Promise<string | null> { return this.value; }
  /** Stores the key. */
  async set(key: string): Promise<void> { this.value = key; }
  /** Removes the key. */
  async clear(): Promise<void> { this.value = null; }
}

/** Fetch that fails like a missing network unless a test replaces it. */
export const offlineFetch = (async () => { throw new TypeError('Network request failed'); }) as unknown as typeof fetch;

/**
 * Fetch whose every answer carries the given model JSON in the OpenAI, Gemini and Anthropic formats at once.
 * @param content Model answer.
 */
export const answeringFetch = (content: unknown): typeof fetch => {
  const text = JSON.stringify(content);
  const body = JSON.stringify({ choices: [{ message: { content: text } }], candidates: [{ content: { parts: [{ text }] } }], content: [{ type: 'text', text }] });
  return (async () => ({ ok: true, status: 200, text: async () => body })) as unknown as typeof fetch;
};

/** Deterministic crypto for tests. */
export class FakeCrypto implements CryptoPort {
  private salts = 0;
  /** Returns a readable pseudo hash. */
  async sha256(s: string): Promise<string> { return `sha(${s})`; }
  /** Returns increasing salts. */
  randomSalt(): string { this.salts += 1; return `salt${this.salts}`; }
  /** Returns bytes filled with an increasing counter (deterministic, different per call). */
  randomBytes(length: number): Uint8Array { this.salts += 1; return new Uint8Array(length).fill(this.salts % 256); }
}

/** Clock fixed to a settable time. */
export class FakeClock implements Clock {
  /** @param current Time returned by now(). */
  constructor(public current: Date = new Date(2026, 10, 15, 9, 0, 0)) {}
  /** Returns the fixed time. */
  now(): Date { return new Date(this.current.getTime()); }
}

/** Sequential ids ("id1", "id2", …). */
export class SequentialIds implements IdGenerator {
  private n = 0;
  /** Returns the next id. */
  next(): string { this.n += 1; return `id${this.n}`; }
}

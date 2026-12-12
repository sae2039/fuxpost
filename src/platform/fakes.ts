/** @file fakes.ts — In-memory stand-ins for every device port, used by tests and the test dependency set. */
import type {
  ScannerPort, DocumentPickerPort, OcrPort, NotificationPort, BiometricsPort, DocumentOutputPort,
  FilePort, NetworkPort, AiClient, CryptoPort, Clock, IdGenerator,
} from './ports';

/** Scanner that returns preset page paths. */
export class FakeScanner implements ScannerPort {
  pages: string[] = ['file://page1.jpg', 'file://page2.jpg'];
  /** Returns the preset pages. */
  async scan(): Promise<string[]> { return this.pages; }
}

/** Picker that returns preset paths or null. */
export class FakeDocumentPicker implements DocumentPickerPort {
  result: string[] | null = ['file://import1.jpg'];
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
  /** Returns the preset availability. */
  async isAvailable(): Promise<boolean> { return this.available; }
  /** Returns the preset authentication result. */
  async authenticate(): Promise<boolean> { return this.succeeds; }
}

/** Output port that records print, PDF, share and mail calls. */
export class FakeDocumentOutput implements DocumentOutputPort {
  calls: { kind: 'print' | 'pdf' | 'share' | 'email'; arg: string }[] = [];
  /** Records a print. */
  async printHtml(html: string): Promise<void> { this.calls.push({ kind: 'print', arg: html }); }
  /** Records a PDF creation and returns a fake path. */
  async htmlToPdf(html: string): Promise<string> { this.calls.push({ kind: 'pdf', arg: html }); return 'file://letter.pdf'; }
  /** Records a share. */
  async share(path: string): Promise<void> { this.calls.push({ kind: 'share', arg: path }); }
  /** Records a mail. */
  async email(_to: string | null, subject: string, attachmentPath: string): Promise<void> { this.calls.push({ kind: 'email', arg: `${subject}|${attachmentPath}` }); }
}

/** File port that records deleted paths. */
export class FakeFiles implements FilePort {
  deleted: string[] = [];
  /** Records the deletion. */
  async delete(path: string): Promise<void> { this.deleted.push(path); }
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
  /** Switches online and notifies listeners. */
  goOnline(): void {
    this.online = true;
    this.listeners.forEach((l) => l());
  }
}

/** AI client that returns a preset answer (or throws) and records what it received. */
export class FakeAiClient implements AiClient {
  response: unknown = {};
  error: Error | null = null;
  received: string[] = [];
  /** Records the text and returns the preset answer. */
  async analyze(text: string): Promise<unknown> {
    this.received.push(text);
    if (this.error) throw this.error;
    return this.response;
  }
}

/** Deterministic crypto for tests. */
export class FakeCrypto implements CryptoPort {
  private salts = 0;
  /** Returns a readable pseudo hash. */
  async sha256(s: string): Promise<string> { return `sha(${s})`; }
  /** Returns increasing salts. */
  randomSalt(): string { this.salts += 1; return `salt${this.salts}`; }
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

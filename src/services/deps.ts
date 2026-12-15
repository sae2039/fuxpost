/** @file deps.ts — The dependency set every service function receives (repository, device ports, clock, ids). */
import type { LetterRepository } from '../data/letterRepository';
import type {
  OcrPort, AiClient, AiKeyPort, NetworkPort, NotificationPort, FilePort, DocumentOutputPort, CryptoPort, Clock, IdGenerator, SwitchableCloud, BackupKeyPort,
  NetworkScannerPort, AccountStorePort, BackupCredentialPort, DataKeyStorePort, MirrorPort,
} from '../platform/ports';
import type { TimelineEvent } from '../domain/types';
import { toIsoDate } from '../domain/dates';

/** Dependencies of the service layer. */
export type ServiceDeps = {
  repo: LetterRepository;
  ocr: OcrPort;
  ai: AiClient;
  aiKey: AiKeyPort;
  /** HTTP for the connection test (the real app passes the global fetch). */
  fetch: typeof fetch;
  network: NetworkPort;
  notifications: NotificationPort;
  files: FilePort;
  output: DocumentOutputPort;
  crypto: CryptoPort;
  cloud: SwitchableCloud;
  backupKey: BackupKeyPort;
  account: AccountStorePort;
  backupCredentials: BackupCredentialPort;
  /** Wrapped data keys (PIN and recovery key). */
  dataKeyStore: DataKeyStorePort;
  /** Local copy of the encrypted backup files. */
  mirror: MirrorPort;
  clock: Clock;
  ids: IdGenerator;
  /** Device locale ("de-DE"); decides the language while the user has not chosen one. */
  locale: string;
  networkScanner: NetworkScannerPort;
  onProgress?: (step: 1 | 2 | 3 | 4) => void;
  /** Asked before the redacted text leaves the phone; false keeps the letter waiting. */
  confirmSend?: (redactedText: string) => Promise<boolean>;
};

/** Thrown when an action refers to a letter that does not exist. */
class LetterNotFound extends Error {
  /** @param id Missing letter id. */
  constructor(id: string) {
    super(`Brief nicht gefunden: ${id}`);
    this.name = 'LetterNotFound';
  }
}

/**
 * Loads a letter or throws LetterNotFound.
 * @param deps Services. @param id Letter id.
 */
export const requireLetter = async (deps: ServiceDeps, id: string) => {
  const l = await deps.repo.getLetter(id);
  if (!l) throw new LetterNotFound(id);
  return l;
};

/**
 * Appends a timeline entry dated today.
 * @param deps Services. @param letterId Letter. @param kind Event kind. @param text Shown text.
 */
export const logEvent = (deps: ServiceDeps, letterId: string, kind: TimelineEvent['kind'], text: string): Promise<void> =>
  deps.repo.addEvent({ id: deps.ids.next(), letterId, date: toIsoDate(deps.clock.now()), kind, text });

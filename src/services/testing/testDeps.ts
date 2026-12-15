/** @file testDeps.ts — Builds the service dependencies with fakes and a migrated in-memory database, for tests. */
import { openSqlJsDatabase } from '../../data/testing/sqlJsDatabase';
import { migrate } from '../../data/migrations';
import { LetterRepository } from '../../data/letterRepository';
import {
  FakeOcr, FakeAiClient, FakeNetwork, FakeNotifications, FakeFiles, FakeDocumentOutput, FakeCrypto, FakeClock, SequentialIds,
  FakeBackupCloud, FakeBackupKey, FakeDataKeyStore, FakeMirror, FakeAiKey, FakeNetworkScanner, FakeAccountStore, FakeBackupCredentials, offlineFetch,
} from '../../platform/fakes';
import type { ServiceDeps } from '../deps';

/** Service dependencies with concrete fake types, so tests can inspect them. */
export type TestServiceDeps = ServiceDeps & {
  ocr: FakeOcr; ai: FakeAiClient; network: FakeNetwork; notifications: FakeNotifications;
  files: FakeFiles; output: FakeDocumentOutput; clock: FakeClock; cloud: FakeBackupCloud; backupKey: FakeBackupKey; aiKey: FakeAiKey;
  networkScanner: FakeNetworkScanner; account: FakeAccountStore; backupCredentials: FakeBackupCredentials; dataKeyStore: FakeDataKeyStore; mirror: FakeMirror;
};

/**
 * Creates fresh test dependencies (clock fixed to 15.11.2026 09:00).
 */
export const createServiceTestDeps = async (): Promise<TestServiceDeps> => {
  const db = await openSqlJsDatabase();
  await migrate(db);
  return {
    repo: new LetterRepository(db),
    ocr: new FakeOcr(),
    ai: new FakeAiClient(),
    aiKey: new FakeAiKey(),
    fetch: offlineFetch,
    network: new FakeNetwork(),
    notifications: new FakeNotifications(),
    files: new FakeFiles(),
    output: new FakeDocumentOutput(),
    crypto: new FakeCrypto(),
    cloud: new FakeBackupCloud(),
    backupKey: new FakeBackupKey(),
    account: new FakeAccountStore(),
    backupCredentials: new FakeBackupCredentials(),
    dataKeyStore: new FakeDataKeyStore(),
    mirror: new FakeMirror(),
    clock: new FakeClock(),
    ids: new SequentialIds(),
    locale: 'de-DE',
    networkScanner: new FakeNetworkScanner(),
  };
};

/** @file dependencies.ts — Wires the real device adapters, the encrypted database and the user's own AI connection for the app. */
import { openExpoDatabase } from '../data/expoSqlDatabase';
import { composeMirror } from '../platform/composeMirror';
import { expoPublicMirror } from '../platform/expo/publicMirror';
import { migrate } from '../data/migrations';
import { LetterRepository } from '../data/letterRepository';
import { expoScanner, expoDocumentPicker, expoOcr } from '../platform/expo/capture';
import {
  expoNotifications, expoBiometrics, expoDocumentOutput, expoFiles, expoNetwork, expoCrypto, expoBackupKey, expoAiKey, expoAccountStore, expoBackupCredentials, expoKeyStore, expoMirror, expoViewCache, systemClock, uuidIds, wifiIpAddress,
} from '../platform/expo/device';
import { createNetworkScanner } from '../platform/expo/networkScanner';
import { expoCamera } from '../platform/expo/camera';
import { createConfiguredAiClient } from '../platform/ai';
import { createGoogleDriveCloud } from '../platform/googleDriveCloud';
import { createSwitchableCloud } from '../platform/cloudRouter';
import { createEncryptedFiles } from '../platform/encryptedFiles';
import { createFolderCloud } from '../platform/folderCloud';
import { createWebDavCloud } from '../platform/webdavCloud';
import { expoSaf } from '../platform/expo/safAccess';
import { googleAuth } from '../platform/expo/googleAuth';
import type { AppDeps } from './appDeps';

/**
 * Opens the encrypted database with the key from the Keystore and returns the real dependency set.
 */
export const createDependencies = async (): Promise<AppDeps> => {
  const dbKey = await expoKeyStore.getOrCreateDbKey();
  const dataKey = Uint8Array.from(dbKey.match(/../g) ?? [], (h) => parseInt(h, 16));
  const db = await openExpoDatabase(dbKey);
  await migrate(db);
  const repo = new LetterRepository(db);
  return {
    repo,
    ocr: expoOcr,
    ai: createConfiguredAiClient(repo, expoAiKey),
    aiKey: expoAiKey,
    fetch: (input, init) => fetch(input, init),
    network: expoNetwork,
    notifications: expoNotifications,
    files: createEncryptedFiles(expoFiles, dataKey, expoCrypto.randomBytes, expoViewCache),
    output: expoDocumentOutput,
    crypto: expoCrypto,
    cloud: createSwitchableCloud({
      google: createGoogleDriveCloud(googleAuth),
      folder: (uri) => createFolderCloud(expoSaf, uri),
      webdav: (cfg) => createWebDavCloud(cfg, (input, init) => fetch(input, init)),
    }),
    backupKey: expoBackupKey,
    account: expoAccountStore,
    backupCredentials: expoBackupCredentials,
    mirror: composeMirror(expoMirror, expoPublicMirror),
    clock: systemClock,
    ids: uuidIds,
    locale: Intl.DateTimeFormat().resolvedOptions().locale,
    networkScanner: createNetworkScanner((input, init) => fetch(input, init), expoFiles, wifiIpAddress),
    camera: expoCamera,
    scanner: expoScanner,
    picker: expoDocumentPicker,
    biometrics: expoBiometrics,
    dataKey,
  };
};

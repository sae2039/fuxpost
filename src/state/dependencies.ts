/** @file dependencies.ts — Wires the real device adapters, the encrypted database and the user's own AI connection for the app. */
import { openExpoDatabase } from '../data/expoSqlDatabase';
import { migrate } from '../data/migrations';
import { LetterRepository } from '../data/letterRepository';
import { expoScanner, expoDocumentPicker, expoOcr } from '../platform/expo/capture';
import {
  expoNotifications, expoBiometrics, expoDocumentOutput, expoFiles, expoNetwork, expoCrypto, expoBackupKey, expoAiKey, expoAccountStore, expoBackupCredentials, expoDataKeyStore, expoMirror, expoViewCache, systemClock, uuidIds, wifiIpAddress,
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
 * Opens the encrypted database with the data key and returns the real dependency set.
 * @param dataKey The data key K, opened by the PIN or the biometric check.
 */
export const createDependencies = async (dataKey: Uint8Array): Promise<AppDeps> => {
  const db = await openExpoDatabase(Array.from(dataKey, (b) => b.toString(16).padStart(2, '0')).join(''));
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
    dataKeyStore: expoDataKeyStore,
    mirror: expoMirror,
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

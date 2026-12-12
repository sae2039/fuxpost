/** @file dependencies.ts — Wires the real device adapters, the encrypted database and the user's own AI connection for the app. */
import { openExpoDatabase } from '../data/expoSqlDatabase';
import { migrate } from '../data/migrations';
import { LetterRepository } from '../data/letterRepository';
import { expoScanner, expoDocumentPicker, expoOcr } from '../platform/expo/capture';
import {
  expoNotifications, expoBiometrics, expoDocumentOutput, expoFiles, expoNetwork, expoCrypto, expoKeyStore, expoBackupKey, expoAiKey, systemClock, uuidIds,
} from '../platform/expo/device';
import { createConfiguredAiClient } from '../platform/ai';
import { createGoogleDriveCloud } from '../platform/googleDriveCloud';
import { googleAuth } from '../platform/expo/googleAuth';
import type { AppDeps } from './appDeps';

/**
 * Opens the encrypted database and returns the real dependency set.
 */
export const createDependencies = async (): Promise<AppDeps> => {
  const db = await openExpoDatabase(await expoKeyStore.getOrCreateDbKey());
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
    files: expoFiles,
    output: expoDocumentOutput,
    crypto: expoCrypto,
    cloud: createGoogleDriveCloud(googleAuth),
    backupKey: expoBackupKey,
    clock: systemClock,
    ids: uuidIds,
    scanner: expoScanner,
    picker: expoDocumentPicker,
    biometrics: expoBiometrics,
  };
};

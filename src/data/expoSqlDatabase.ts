/** @file expoSqlDatabase.ts — SqlDatabase on expo-sqlite with SQLCipher encryption (AES-256), key from the Keychain/Keystore. */
import * as SQLite from 'expo-sqlite';
import type { SqlDatabase, SqlParam } from './sqlDatabase';

const DB_NAME = 'fuxpost.db';

/**
 * Opens (or creates) the encrypted database.
 * @param key Hex key from the secure key store.
 */
export const openExpoDatabase = async (key: string): Promise<SqlDatabase> => {
  if (!/^[0-9a-f]{64}$/.test(key)) throw new Error('Ungültiger Datenbankschlüssel');
  const db = await SQLite.openDatabaseAsync(DB_NAME);
  await db.execAsync(`PRAGMA key = "x'${key}'"`);
  await db.execAsync('PRAGMA journal_mode = WAL');
  return {
    /** Runs a statement without result rows. */
    async execute(sql: string, params: SqlParam[] = []) {
      await db.runAsync(sql, params);
    },
    /** Runs a query and returns all rows. */
    query<T>(sql: string, params: SqlParam[] = []) {
      return db.getAllAsync<T>(sql, params);
    },
    /** Runs fn in a transaction. */
    transaction(fn: () => Promise<void>) {
      return db.withTransactionAsync(fn);
    },
  };
};

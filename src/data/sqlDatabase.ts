/** @file sqlDatabase.ts — Minimal SQL interface the repository needs; implemented by expo-sqlite in the app and sql.js in tests. */

/** Allowed parameter values for SQL statements. */
export type SqlParam = string | number | null;

/** Small async SQL interface. */
export type SqlDatabase = {
  execute(sql: string, params?: SqlParam[]): Promise<void>;
  query<T>(sql: string, params?: SqlParam[]): Promise<T[]>;
  transaction(fn: () => Promise<void>): Promise<void>;
};

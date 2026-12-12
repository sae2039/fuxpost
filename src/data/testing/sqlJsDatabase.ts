/** @file sqlJsDatabase.ts — SqlDatabase on sql.js (WASM SQLite in memory) so the real SQL runs in Node tests. */
import initSqlJs from 'sql.js';
import type { SqlDatabase, SqlParam } from '../sqlDatabase';

/**
 * Opens a fresh in-memory SQLite database for one test.
 */
export const openSqlJsDatabase = async (): Promise<SqlDatabase> => {
  const SQL = await initSqlJs();
  const db = new SQL.Database();
  return {
    /** Runs a statement without result rows. */
    async execute(sql: string, params: SqlParam[] = []) {
      db.run(sql, params);
    },
    /** Runs a query and returns the rows as objects. */
    async query<T>(sql: string, params: SqlParam[] = []) {
      const stmt = db.prepare(sql);
      stmt.bind(params);
      const rows: T[] = [];
      while (stmt.step()) rows.push(stmt.getAsObject() as T);
      stmt.free();
      return rows;
    },
    /** Runs fn inside BEGIN/COMMIT, rolling back on error. */
    async transaction(fn: () => Promise<void>) {
      db.run('BEGIN');
      try {
        await fn();
        db.run('COMMIT');
      } catch (e) {
        db.run('ROLLBACK');
        throw e;
      }
    },
  };
};

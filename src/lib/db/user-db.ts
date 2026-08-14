import * as SQLite from 'expo-sqlite';

/**
 * User data lives in its own database, deliberately separate from the content
 * database. Content ships as a bundled asset and gets replaced wholesale when a
 * new hymnal is published; keeping favourites and settings out of that file is
 * what makes a content update safe.
 *
 * Everything here is synchronous. That is the entire point: the theme and
 * reading size are read during the first render pass, so the app never paints a
 * light frame before flipping to dark.
 */

let db: SQLite.SQLiteDatabase | null = null;

function handle(): SQLite.SQLiteDatabase {
  if (!db) {
    db = SQLite.openDatabaseSync('user.db');
    db.execSync(`
      PRAGMA journal_mode = WAL;
      CREATE TABLE IF NOT EXISTS kv (key TEXT PRIMARY KEY, value TEXT NOT NULL);
    `);
  }
  return db;
}

/** Synchronous key/value store shaped for zustand's persist middleware. */
export const kvStorage = {
  getItem(name: string): string | null {
    try {
      const row = handle().getFirstSync<{ value: string }>('SELECT value FROM kv WHERE key = ?', [
        name,
      ]);
      return row?.value ?? null;
    } catch {
      // A corrupt or unreadable store must not stop the app from opening —
      // the user simply gets defaults.
      return null;
    }
  },
  setItem(name: string, value: string): void {
    try {
      handle().runSync('INSERT OR REPLACE INTO kv (key, value) VALUES (?, ?)', [name, value]);
    } catch {
      // Persisting a preference is best-effort; losing it is not worth a crash.
    }
  },
  removeItem(name: string): void {
    try {
      handle().runSync('DELETE FROM kv WHERE key = ?', [name]);
    } catch {
      /* see above */
    }
  },
};

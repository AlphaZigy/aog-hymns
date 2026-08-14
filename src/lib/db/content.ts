import * as SQLite from 'expo-sqlite';
import { kvStorage } from './user-db';

/**
 * Must match CONTENT_VERSION in scripts/build-content.mjs. When the bundled
 * hymnal changes, bumping this is what makes installed apps replace their copy.
 */
export const BUNDLED_CONTENT_VERSION = 1;

const DB_NAME = 'hymnal.db';
const VERSION_KEY = 'content_version';

let db: SQLite.SQLiteDatabase | null = null;

/**
 * Copies the bundled hymnal into place if needed, then opens it.
 *
 * The content database is treated as disposable: it is replaced wholesale on a
 * version bump. That is safe only because user data lives in a separate file —
 * see user-db.ts.
 */
export async function initContentDatabase(): Promise<void> {
  const installed = kvStorage.getItem(VERSION_KEY);
  const needsImport = installed !== String(BUNDLED_CONTENT_VERSION);

  if (needsImport) {
    await SQLite.importDatabaseFromAssetAsync(DB_NAME, {
      assetId: require('../../../assets/content/hymnal.db'),
      forceOverwrite: true,
    });
    kvStorage.setItem(VERSION_KEY, String(BUNDLED_CONTENT_VERSION));
  }

  db = await SQLite.openDatabaseAsync(DB_NAME);
}

export function contentDb(): SQLite.SQLiteDatabase {
  if (!db) throw new Error('Content database used before initContentDatabase() resolved');
  return db;
}

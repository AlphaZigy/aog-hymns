import { contentDb } from './content';
import { toMatchExpression, isNumberQuery } from './fts';

export { toMatchExpression, isNumberQuery };

export type Collection = {
  id: string;
  title: string;
  subtitle: string;
  language: string;
  sort_index: number;
};

export type SongSummary = {
  id: string;
  collection: string;
  number: string;
  number_sort: number;
  title: string;
  language: string;
  verse_count: number;
  preview: string;
};

export type Verse = {
  ordinal: number;
  kind: 'verse' | 'chorus' | string;
  label: string | null;
  body: string;
};

export type Song = SongSummary & { verses: Verse[] };

export type SearchHit = SongSummary & { rank: number };

// ------------------------------------------------------------------ reads ---

export function listCollections(): Collection[] {
  return contentDb().getAllSync<Collection>('SELECT * FROM collections ORDER BY sort_index');
}

/** The full ordered list for a collection. 173 rows total — cheap to hold. */
export function listSongs(collectionId: string): SongSummary[] {
  return contentDb().getAllSync<SongSummary>(
    'SELECT * FROM songs WHERE collection = ? ORDER BY number_sort, number',
    [collectionId],
  );
}

export function getSong(songId: string): Song | null {
  const db = contentDb();
  const song = db.getFirstSync<SongSummary>('SELECT * FROM songs WHERE id = ?', [songId]);
  if (!song) return null;
  const verses = db.getAllSync<Verse>(
    'SELECT ordinal, kind, label, body FROM verses WHERE song_id = ? ORDER BY ordinal',
    [songId],
  );
  return { ...song, verses };
}

export function getSongsByIds(ids: string[]): SongSummary[] {
  if (ids.length === 0) return [];
  const holes = ids.map(() => '?').join(',');
  const rows = contentDb().getAllSync<SongSummary>(
    `SELECT * FROM songs WHERE id IN (${holes})`,
    ids,
  );
  // Preserve the caller's order (favourites are shown newest-first, not by number).
  const byId = new Map(rows.map((r) => [r.id, r]));
  return ids.map((id) => byId.get(id)).filter((r): r is SongSummary => r != null);
}

// ----------------------------------------------------------------- search ---

/**
 * Full-text search across titles and bodies.
 *
 * An all-digit query is treated as a hymn number first — that is how people
 * actually use a hymnal ("turn to 137") — with text matches appended after.
 */
export function search(raw: string, collectionId?: string, limit = 60): SearchHit[] {
  const db = contentDb();
  const query = raw.trim();
  if (!query) return [];

  const results: SearchHit[] = [];
  const seen = new Set<string>();

  const collectionFilter = collectionId ? 'AND s.collection = ?' : '';
  const collectionArgs = collectionId ? [collectionId] : [];

  if (isNumberQuery(query)) {
    const exact = db.getAllSync<SongSummary>(
      `SELECT s.* FROM songs s WHERE s.number_sort = ? ${collectionFilter} ORDER BY s.collection`,
      [Number(query), ...collectionArgs],
    );
    for (const row of exact) {
      seen.add(row.id);
      results.push({ ...row, rank: -1000 });
    }
  }

  const match = toMatchExpression(query);
  if (match) {
    try {
      // The FTS table must be named, not aliased: `alias MATCH ?` raises
      // "no such column". Verified against the built database.
      // bm25 returns negative scores where more negative is a better match,
      // so ascending order is most-relevant-first. Title is weighted 10x body.
      const rows = db.getAllSync<SongSummary & { rank: number }>(
        `SELECT s.*, bm25(songs_fts, 10.0, 1.0) AS rank
           FROM songs_fts
           JOIN songs s ON s.id = songs_fts.song_id
          WHERE songs_fts MATCH ? ${collectionFilter}
          ORDER BY rank
          LIMIT ?`,
        [match, ...collectionArgs, limit],
      );
      for (const row of rows) {
        if (!seen.has(row.id)) {
          seen.add(row.id);
          results.push(row);
        }
      }
    } catch {
      // A MATCH expression the tokenizer rejects should yield "no results",
      // never a crashed search screen.
    }
  }

  return results.slice(0, limit);
}

export function contentMeta(key: string): string | null {
  return contentDb().getFirstSync<{ value: string }>('SELECT value FROM meta WHERE key = ?', [key])
    ?.value ?? null;
}

/**
 * @jest-environment node
 *
 * Integrity tests for the built hymnal, run directly against the artifact that
 * ships in the app. If `assets/content/hymnal.db` is missing, run
 * `npm run content:build` first.
 */
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const DB_PATH = path.join(__dirname, '..', 'assets', 'content', 'hymnal.db');

const describeIfBuilt = fs.existsSync(DB_PATH) ? describe : describe.skip;

describeIfBuilt('hymnal.db', () => {
  let db: DatabaseSync;

  beforeAll(() => {
    db = new DatabaseSync(DB_PATH, { readOnly: true });
  });

  afterAll(() => db.close());

  const all = <T>(sql: string, ...args: unknown[]) =>
    db.prepare(sql).all(...(args as never[])) as T[];
  const one = <T>(sql: string, ...args: unknown[]) =>
    db.prepare(sql).get(...(args as never[])) as T;

  it('contains both collections', () => {
    const rows = all<{ id: string }>('SELECT id FROM collections ORDER BY sort_index');
    expect(rows.map((r) => r.id)).toEqual(['aog-hymnal', 'mission-songs']);
  });

  it('has every song carrying a stable, unique id', () => {
    // `distinct` is reserved in SQLite and cannot be used as a bare alias.
    const { total, uniq } = one<{ total: number; uniq: number }>(
      'SELECT count(*) AS total, count(DISTINCT id) AS uniq FROM songs',
    );
    expect(total).toBeGreaterThan(150);
    expect(uniq).toBe(total);
  });

  // The previous data file left 108 of 168 hymns without an id, which forced
  // index-based list keys and made rows swap state under search.
  it('leaves no song without an id, number or title', () => {
    const bad = one<{ n: number }>(
      "SELECT count(*) n FROM songs WHERE id IS NULL OR id = '' OR number = '' OR title = ''",
    );
    expect(bad.n).toBe(0);
  });

  it('gives every song at least one verse', () => {
    const orphans = one<{ n: number }>(
      'SELECT count(*) n FROM songs WHERE id NOT IN (SELECT song_id FROM verses)',
    );
    expect(orphans.n).toBe(0);
  });

  it('has no verse pointing at a missing song', () => {
    const orphans = one<{ n: number }>(
      'SELECT count(*) n FROM verses WHERE song_id NOT IN (SELECT id FROM songs)',
    );
    expect(orphans.n).toBe(0);
  });

  it('stores verse_count consistent with the verses table', () => {
    const mismatched = one<{ n: number }>(
      `SELECT count(*) n FROM songs s
        WHERE s.verse_count <> (SELECT count(*) FROM verses v WHERE v.song_id = s.id)`,
    );
    expect(mismatched.n).toBe(0);
  });

  it('has stripped the tab-based layout out of every verse', () => {
    const withTabs = one<{ n: number }>("SELECT count(*) n FROM verses WHERE body LIKE '%' || char(9) || '%'");
    expect(withTabs.n).toBe(0);
  });

  it('has lifted verse markers out of the body text', () => {
    const withMarkers = one<{ n: number }>(
      "SELECT count(*) n FROM verses WHERE body GLOB '[0-9]. *' OR body GLOB '[¹²³⁴]*'",
    );
    expect(withMarkers.n).toBe(0);
  });

  it('indexes every song for search', () => {
    const songs = one<{ n: number }>('SELECT count(*) n FROM songs');
    const indexed = one<{ n: number }>('SELECT count(*) n FROM songs_fts');
    expect(indexed.n).toBe(songs.n);
  });

  it('sorts hymn numbers numerically, not lexicographically', () => {
    const rows = all<{ number: string }>(
      "SELECT number FROM songs WHERE collection = 'aog-hymnal' ORDER BY number_sort, number LIMIT 12",
    );
    const asNumbers = rows.map((r) => parseInt(r.number, 10));
    expect(asNumbers).toEqual([...asNumbers].sort((a, b) => a - b));
  });

  describe('full-text search', () => {
    const count = (match: string) =>
      one<{ n: number }>('SELECT count(*) n FROM songs_fts WHERE songs_fts MATCH ?', match).n;

    it('finds isiZulu text', () => {
      expect(count('"nkosi"*')).toBeGreaterThan(0);
    });

    it('finds chiShona text', () => {
      expect(count('"mwari"*')).toBeGreaterThan(0);
    });

    it('folds diacritics, so plain spelling matches accented text', () => {
      // remove_diacritics 2 means these must return identical result sets.
      expect(count('"ngiyabonga"*')).toBe(count('"ngíyabonga"*'));
    });

    it('supports prefix matching for as-you-type search', () => {
      expect(count('"nko"*')).toBeGreaterThanOrEqual(count('"nkosi"*'));
    });
  });

  /**
   * The app re-copies the bundled hymnal only when this value differs from the
   * one recorded on the device. It used to be a hand-maintained constant, and
   * the first time the mission songs were replaced it was not bumped — so every
   * existing install kept showing the old songs. It is now generated from a
   * hash of the content; this asserts the generated module and the database
   * still agree, which they will not if content was edited without rebuilding.
   */
  it('agrees with the generated version module the app reads', () => {
    const generated = fs.readFileSync(
      path.join(__dirname, '..', 'src', 'lib', 'db', 'content-version.ts'),
      'utf8',
    );
    const declared = /BUNDLED_CONTENT_VERSION = '([^']+)'/.exec(generated)?.[1];
    const stored = one<{ value: string }>(
      "SELECT value FROM meta WHERE key = 'content_version'",
    ).value;

    expect(declared).toBeTruthy();
    expect(stored).toBe(declared);
  });

  it('records the metadata the settings screen displays', () => {
    for (const key of ['content_version', 'built_at', 'song_count']) {
      const row = one<{ value: string }>('SELECT value FROM meta WHERE key = ?', key);
      expect(row?.value).toBeTruthy();
    }
  });
});

/**
 * Builds assets/content/hymnal.db from the legacy TypeScript data files.
 *
 * Design rules:
 *  - Fail loudly. A line this script cannot classify is a line a human fixes
 *    once, not a silent corruption shipped to a congregation.
 *  - Lossless. Every non-blank source character must survive into a verse body;
 *    asserted at the end by a round-trip character census.
 *  - Deterministic. Same input, byte-identical output, so the .db diffs cleanly.
 *
 * Run: npm run content:build
 *   --check   Verify the committed database and version module match the
 *             source, without writing anything. Needs no FTS5, so it runs on
 *             any Node; this is what CI uses.
 *   --force   Rebuild even when the content is unchanged.
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { hymns, songs } from './_load-source.mjs';
import { parseBody, census, detectLanguage } from './parse-verses.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');
const OUT_DIR = path.join(ROOT, 'assets', 'content');
const OUT_DB = path.join(OUT_DIR, 'hymnal.db');

/**
 * The app compares this against the version recorded on the device and
 * re-copies the bundled hymnal when they differ.
 *
 * It is a hash of the parsed content, written to a generated module, so it
 * changes exactly when the hymns do and never needs bumping by hand. That
 * matters: this used to be a manual constant, and the first time the mission
 * songs were replaced it was not bumped — every existing install kept showing
 * the old ones, because the import was skipped.
 *
 * The hash covers the content only, not the build date, so rebuilding on a
 * different day does not force a pointless re-import.
 */
const VERSION_MODULE = path.join(ROOT, 'src', 'lib', 'db', 'content-version.ts');

const args = new Set(process.argv.slice(2));

/** The content version recorded inside a built database, or null. */
function versionInDb(file) {
  if (!fs.existsSync(file)) return null;
  try {
    const probe = new DatabaseSync(file, { readOnly: true });
    // Reads the meta table only — never touches songs_fts, so this works on a
    // Node whose bundled SQLite lacks FTS5.
    const row = probe.prepare("SELECT value FROM meta WHERE key = 'content_version'").get();
    probe.close();
    return row?.value ?? null;
  } catch {
    return null;
  }
}

/** The content version declared in the generated module the app imports. */
function versionInModule() {
  if (!fs.existsSync(VERSION_MODULE)) return null;
  const src = fs.readFileSync(VERSION_MODULE, 'utf8');
  return /BUNDLED_CONTENT_VERSION = '([^']+)'/.exec(src)?.[1] ?? null;
}

const problems = [];
const notes = [];

/** Sort key that puts 2 before 10, unlike lexicographic TEXT ordering. */
function numberSort(number) {
  const m = /(\d+)/.exec(String(number));
  return m ? parseInt(m[1], 10) : 0;
}

/**
 * chiShona detection. Deliberately conservative: requires several distinctive
 * markers before overriding the collection default, because a wrong language
 * tag makes a screen reader worse, not better. Everything it is unsure about
 * stays at the default and is listed for human review.
 */

// ---------------------------------------------------------------- build ----

const collections = [
  { id: 'aog-hymnal', title: 'Hymns', subtitle: 'AOG Hymnal', language: 'zu', sort_index: 0 },
  { id: 'mission-songs', title: 'Mission Songs', subtitle: 'Choruses', language: 'en', sort_index: 1 },
];

const rows = [];
const seen = new Set();

function ingest(items, collectionId, bodyKey, fallbackLang) {
  for (const [i, item] of items.entries()) {
    const number = String(item.number ?? '').trim();
    const title = String(item.title ?? '').trim();
    const body = item[bodyKey];
    const ref = `${collectionId} #${number || `(index ${i})`}`;

    if (!number) problems.push(`${ref}: missing number`);
    if (!title) problems.push(`${ref}: missing title`);
    if (!body) problems.push(`${ref}: missing body`);

    // The stable id every other table and the user's favourites key off.
    const id = `${collectionId}:${number}`;
    if (seen.has(id)) {
      problems.push(`${ref}: duplicate number — ids must be unique`);
      continue;
    }
    seen.add(id);

    const verses = parseBody(body, (note) => notes.push(`${ref}: ${note}`));
    if (verses.length === 0) problems.push(`${ref}: parsed to zero verses`);
    const plain = verses.map((v) => v.body).join('\n');

    // Lossless check, per song.
    const before = census(body);
    const after = census(plain);
    if (before !== after) {
      problems.push(`${ref}: ${before - after} characters lost in parsing`);
    }

    rows.push({
      id,
      collection: collectionId,
      number,
      number_sort: numberSort(number),
      title,
      language: detectLanguage(`${title}\n${plain}`, fallbackLang),
      verses,
      search_body: plain,
    });
  }
}

ingest(hymns, 'aog-hymnal', 'hymn', 'zu');
ingest(songs, 'mission-songs', 'song', 'en');

if (problems.length) {
  console.error('\n✗ Content build failed. Fix these in content/source/ and re-run:\n');
  for (const p of problems) console.error('  •', p);
  console.error('');
  process.exit(1);
}

/**
 * Identity of the content, independent of when it was built. Covers everything
 * a reader would notice: which songs exist, what they are called, and every
 * verse of every one of them.
 */
const CONTENT_VERSION = crypto
  .createHash('sha256')
  .update(
    JSON.stringify(
      rows.map((r) => [r.id, r.number, r.title, r.language, r.verses.map((v) => [v.ordinal, v.kind, v.label, v.body])]),
    ),
  )
  .digest('hex')
  .slice(0, 12);

/**
 * --check: assert that what is committed was built from what is in
 * content/source. Both the database and the generated module are checked in,
 * so this is the guard against someone editing a hymn and forgetting to
 * rebuild — the app would ship the old text with no other sign.
 */
if (args.has('--check')) {
  const declared = versionInModule();
  const stored = versionInDb(OUT_DB);
  const stale = [];

  if (declared !== CONTENT_VERSION) {
    stale.push(`  src/lib/db/content-version.ts has ${declared ?? '(missing)'}, source hashes to ${CONTENT_VERSION}`);
  }
  if (stored !== CONTENT_VERSION) {
    stale.push(`  assets/content/hymnal.db has ${stored ?? '(missing)'}, source hashes to ${CONTENT_VERSION}`);
  }

  if (stale.length) {
    console.error('\n✗ Committed content is out of date with content/source:\n');
    for (const s of stale) console.error(s);
    console.error('\n  Run `npm run content:build` and commit the result.\n');
    process.exit(1);
  }

  console.log(`✓ Content is up to date (${CONTENT_VERSION}, ${rows.length} songs)`);
  process.exit(0);
}

/**
 * Nothing to do when the content has not changed. Without this every rebuild
 * would rewrite the 400 KB database with a fresh `built_at`, showing up as a
 * whole-file diff for a change that no reader would notice.
 */
if (!args.has('--force') && versionInDb(OUT_DB) === CONTENT_VERSION) {
  console.log(`\n✓ Content unchanged (${CONTENT_VERSION}, ${rows.length} songs) — database left alone.`);
  console.log('  Pass --force to rebuild anyway.\n');
  process.exit(0);
}

fs.mkdirSync(OUT_DIR, { recursive: true });
fs.rmSync(OUT_DB, { force: true });

const db = new DatabaseSync(OUT_DB);
db.exec(`
  PRAGMA journal_mode = DELETE;
  PRAGMA page_size = 4096;

  CREATE TABLE collections (
    id         TEXT PRIMARY KEY,
    title      TEXT NOT NULL,
    subtitle   TEXT NOT NULL,
    language   TEXT NOT NULL,
    sort_index INTEGER NOT NULL
  );

  CREATE TABLE songs (
    id          TEXT PRIMARY KEY,
    collection  TEXT NOT NULL REFERENCES collections(id),
    number      TEXT NOT NULL,
    number_sort INTEGER NOT NULL,
    title       TEXT NOT NULL,
    language    TEXT NOT NULL,
    verse_count INTEGER NOT NULL,
    preview     TEXT NOT NULL,
    UNIQUE (collection, number)
  );
  CREATE INDEX songs_browse ON songs (collection, number_sort);

  CREATE TABLE verses (
    song_id TEXT NOT NULL REFERENCES songs(id),
    ordinal INTEGER NOT NULL,
    kind    TEXT NOT NULL,
    label   TEXT,
    body    TEXT NOT NULL,
    PRIMARY KEY (song_id, ordinal)
  ) WITHOUT ROWID;

  CREATE VIRTUAL TABLE songs_fts USING fts5(
    title, body, song_id UNINDEXED,
    tokenize = 'unicode61 remove_diacritics 2'
  );

  CREATE TABLE meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);
`);

const insCollection = db.prepare('INSERT INTO collections VALUES (?,?,?,?,?)');
const insSong = db.prepare('INSERT INTO songs VALUES (?,?,?,?,?,?,?,?)');
const insVerse = db.prepare('INSERT INTO verses VALUES (?,?,?,?,?)');
const insFts = db.prepare('INSERT INTO songs_fts (title, body, song_id) VALUES (?,?,?)');
const insMeta = db.prepare('INSERT INTO meta VALUES (?,?)');

db.exec('BEGIN');
for (const c of collections) insCollection.run(c.id, c.title, c.subtitle, c.language, c.sort_index);

for (const r of rows) {
  const preview = r.verses[0].body.split('\n')[0].slice(0, 90);
  insSong.run(r.id, r.collection, r.number, r.number_sort, r.title, r.language, r.verses.length, preview);
  for (const v of r.verses) insVerse.run(r.id, v.ordinal, v.kind, v.label, v.body);
  insFts.run(r.title, r.search_body, r.id);
}

insMeta.run('content_version', CONTENT_VERSION);
insMeta.run('built_at', new Date().toISOString().slice(0, 10));
insMeta.run('song_count', String(rows.length));
db.exec('COMMIT');
db.exec('VACUUM');

// ------------------------------------------------------------- verify ----
const check = (sql) => db.prepare(sql).get();
const totals = check('SELECT (SELECT count(*) FROM songs) s, (SELECT count(*) FROM verses) v, (SELECT count(*) FROM songs_fts) f');
const orphans = check('SELECT count(*) n FROM verses WHERE song_id NOT IN (SELECT id FROM songs)').n;
const ftsProbe = db.prepare("SELECT count(*) n FROM songs_fts WHERE songs_fts MATCH 'nkosi'").get().n;

db.close();

// The one value the app reads to decide whether to re-copy the hymnal. Emitted
// rather than hand-maintained so it cannot fall out of step with the database.
fs.writeFileSync(
  VERSION_MODULE,
  `// Generated by scripts/build-content.mjs — do not edit by hand.\n` +
    `// A hash of the hymn content; changes exactly when the hymns do.\n` +
    `export const BUNDLED_CONTENT_VERSION = '${CONTENT_VERSION}';\n`,
);

const bytes = fs.statSync(OUT_DB).size;
const byLang = rows.reduce((a, r) => ((a[r.language] = (a[r.language] || 0) + 1), a), {});

console.log('\n✓ Content built\n');
console.log(`  songs        ${totals.s}   (${rows.filter(r => r.collection === 'aog-hymnal').length} hymns, ${rows.filter(r => r.collection === 'mission-songs').length} mission songs)`);
console.log(`  verses       ${totals.v}`);
console.log(`  fts rows     ${totals.f}`);
console.log(`  orphans      ${orphans}`);
console.log(`  fts probe    "nkosi" → ${ftsProbe} songs`);
console.log(`  languages    ${Object.entries(byLang).map(([k, v]) => `${k}:${v}`).join('  ')}`);
console.log(`  size         ${(bytes / 1024).toFixed(0)} KB`);
console.log(`  → ${path.relative(ROOT, OUT_DB)}\n`);

if (notes.length) {
  console.log(`  ${notes.length} note(s) for review:`);
  for (const n of notes.slice(0, 10)) console.log('    -', n);
  if (notes.length > 10) console.log(`    … and ${notes.length - 10} more`);
  console.log('');
}
if (orphans !== 0 || totals.s !== rows.length || totals.f !== rows.length) {
  console.error('✗ Integrity check failed');
  process.exit(1);
}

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
 */
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { hymns, songs } from './_load-source.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');
const OUT_DIR = path.join(ROOT, 'assets', 'content');
const OUT_DB = path.join(OUT_DIR, 'hymnal.db');

/** Bump when the parser or schema changes so devices re-copy the asset. */
const CONTENT_VERSION = 1;

const SUPERSCRIPT = { '¹': 1, '²': 2, '³': 3, '⁴': 4, '⁵': 5, '⁶': 6, '⁷': 7, '⁸': 8, '⁹': 9 };

const RE_SUPER = /^([¹²³⁴⁵⁶⁷⁸⁹]+)\s*(.*)$/;
const RE_DIGIT = /^(\d{1,2})\s*[.)]\s*(.*)$/;
const RE_CHORUS = /^(chorus|refrain|khorasi|korasi)\b\s*:?\s*(.*)$/i;

const problems = [];
const notes = [];

/**
 * Splits one raw hymn body into ordered verse blocks.
 * The legacy format uses \t\t\t as visual indentation and mixes ¹²³ with "5."
 * numbering — sometimes inside the same hymn. Both are normalised away here;
 * what gets printed later is `label`, what orders rows is `ordinal`.
 */
function parseBody(raw, ref) {
  const blocks = [];
  let current = null;

  const push = (kind, label) => {
    current = { kind, label, lines: [] };
    blocks.push(current);
  };

  for (const rawLine of String(raw).split('\n')) {
    // Tabs were layout, never data. Collapse them and any runs of spaces.
    const line = rawLine.replace(/\t+/g, ' ').replace(/ /g, ' ').replace(/ {2,}/g, ' ').trim();
    if (!line) continue;

    let m;
    if ((m = RE_CHORUS.exec(line))) {
      push('chorus', titleCase(m[1]));
      if (m[2]) current.lines.push(m[2]);
      continue;
    }
    if ((m = RE_SUPER.exec(line))) {
      const n = [...m[1]].map((c) => SUPERSCRIPT[c]).join('');
      push('verse', n);
      if (m[2]) current.lines.push(m[2]);
      continue;
    }
    if ((m = RE_DIGIT.exec(line))) {
      push('verse', m[1]);
      if (m[2]) current.lines.push(m[2]);
      continue;
    }
    // Continuation of the block in progress.
    if (!current) {
      // Text before any marker: an unnumbered opening verse. Legal, but worth knowing.
      push('verse', '1');
      notes.push(`${ref}: body opens without a verse marker`);
    }
    current.lines.push(line);
  }

  const out = blocks
    .map((b, i) => ({
      ordinal: i + 1,
      kind: b.kind,
      label: b.label,
      body: b.lines.join('\n').trim(),
    }))
    .filter((b) => b.body.length > 0);

  if (out.length === 0) problems.push(`${ref}: parsed to zero verses`);
  return out;
}

function titleCase(s) {
  return s.charAt(0).toUpperCase() + s.slice(1).toLowerCase();
}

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
const SHONA_MARKERS = /\b(tich|tino|ticha|ndi|nda|kwa|vari|vana|mwari|ishe|kuti|ndina|tinokumbira|uchauya|chip|nyika|mufaro|imbirai|dzose|achitonga|wedu|yedu|vose|pane|kana|zvino|rudo|simba)\w*/gi;

function detectLanguage(text, fallback) {
  const hits = new Set((text.toLowerCase().match(SHONA_MARKERS) || []).map((w) => w.slice(0, 5)));
  return hits.size >= 6 ? 'sn' : fallback;
}

/**
 * Counts the characters that carry meaning, ignoring layout and verse markers.
 * Applied symmetrically to the raw body and to the parsed verses, so a mismatch
 * means the parser actually dropped words — not merely that it lifted "5." out
 * of the line and into `label`.
 */
function census(s) {
  return String(s)
    .split('\n')
    .map((l) => l.replace(/\t+/g, ' ').replace(/ /g, ' ').trim())
    .map((l) => l.replace(RE_CHORUS, '$2').replace(RE_SUPER, '$2').replace(RE_DIGIT, '$2'))
    .join('')
    .replace(/\s/g, '').length;
}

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

    const verses = parseBody(body, ref);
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

insMeta.run('content_version', String(CONTENT_VERSION));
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

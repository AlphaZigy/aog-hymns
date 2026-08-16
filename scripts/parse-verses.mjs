/**
 * Verse parsing, isolated from the build script so it can be tested directly.
 *
 * This is the code that decides what a congregation reads, so it is worth
 * testing hard: a wrong classification silently reshapes a hymn.
 */

const SUPERSCRIPT = { '¹': 1, '²': 2, '³': 3, '⁴': 4, '⁵': 5, '⁶': 6, '⁷': 7, '⁸': 8, '⁹': 9 };

export const RE_SUPER = /^([¹²³⁴⁵⁶⁷⁸⁹]+)\s*(.*)$/;
export const RE_DIGIT = /^(\d{1,2})\s*[.)]\s*(.*)$/;
export const RE_CHORUS = /^(chorus|refrain|khorasi|korasi)\b\s*:?\s*(.*)$/i;

/**
 * Some sources delimit the verse number with a tab rather than a full stop —
 * "1<tab>If you believe" instead of "1. If you believe". This must run on the
 * raw line, before tabs collapse into spaces, or it becomes impossible to tell
 * apart from a lyric that merely begins with a digit.
 */
const RE_DIGIT_TAB = /^(\d{1,2})\t+\s*(.*)$/;

export const preNormalize = (rawLine) => String(rawLine).replace(RE_DIGIT_TAB, '$1. $2');

/** Strips layout: tabs, non-breaking spaces and runs of spaces. */
export const cleanLine = (rawLine) =>
  preNormalize(rawLine)
    .replace(/\t+/g, ' ')
    .replace(/ /g, ' ')
    .replace(/ {2,}/g, ' ')
    .trim();

function titleCase(s) {
  return s.charAt(0).toUpperCase() + s.slice(1).toLowerCase();
}

/**
 * Splits one raw body into ordered verse blocks.
 *
 * @param {string} raw the source string
 * @param {(note: string) => void} [onNote] receives a human-readable note for
 *   anything unusual but legal, such as a body that opens without a marker
 * @returns {{ordinal: number, kind: string, label: string, body: string}[]}
 *   blocks with `ordinal` as the sort key and `label` as what gets printed
 */
export function parseBody(raw, onNote = () => {}) {
  const blocks = [];
  let current = null;

  const push = (kind, label) => {
    current = { kind, label, lines: [] };
    blocks.push(current);
  };

  for (const rawLine of String(raw).split('\n')) {
    const line = cleanLine(rawLine);
    if (!line) continue;

    let m;
    if ((m = RE_CHORUS.exec(line))) {
      push('chorus', titleCase(m[1]));
      if (m[2]) current.lines.push(m[2]);
      continue;
    }
    if ((m = RE_SUPER.exec(line))) {
      push('verse', [...m[1]].map((c) => SUPERSCRIPT[c]).join(''));
      if (m[2]) current.lines.push(m[2]);
      continue;
    }
    if ((m = RE_DIGIT.exec(line))) {
      push('verse', m[1]);
      if (m[2]) current.lines.push(m[2]);
      continue;
    }
    if (!current) {
      push('verse', '1');
      onNote('body opens without a verse marker');
    }
    current.lines.push(line);
  }

  return blocks
    .map((b, i) => ({
      ordinal: i + 1,
      kind: b.kind,
      label: b.label,
      body: b.lines.join('\n').trim(),
    }))
    .filter((b) => b.body.length > 0);
}

/**
 * chiShona detection. Deliberately conservative: several distinctive markers
 * must appear before the collection default is overridden, because a wrong
 * language tag makes a screen reader worse rather than better.
 *
 * Built fresh per call rather than shared: a `/g` regex carries `lastIndex`
 * state, and a module-level one is an easy source of order-dependent bugs.
 */
const SHONA_MARKERS = [
  'tich', 'tino', 'ticha', 'ndi', 'nda', 'kwa', 'vari', 'vana', 'mwari', 'ishe',
  'kuti', 'ndina', 'tinokumbira', 'uchauya', 'chip', 'nyika', 'mufaro', 'imbirai',
  'dzose', 'achitonga', 'wedu', 'yedu', 'vose', 'pane', 'kana', 'zvino', 'rudo', 'simba',
];

const MIN_SHONA_HITS = 6;

export function detectLanguage(text, fallback) {
  const re = new RegExp(String.raw`\b(${SHONA_MARKERS.join('|')})\w*`, 'gi');
  const hits = new Set((String(text).toLowerCase().match(re) ?? []).map((w) => w.slice(0, 5)));
  return hits.size >= MIN_SHONA_HITS ? 'sn' : fallback;
}

/**
 * Counts the characters that carry meaning, ignoring layout and verse markers.
 * Applied symmetrically to the raw body and to the parsed verses, so a mismatch
 * means the parser actually dropped words — not merely that it lifted "5." out
 * of the line and into `label`.
 */
export function census(s) {
  return String(s)
    .split('\n')
    .map(cleanLine)
    .map((l) => l.replace(RE_CHORUS, '$2').replace(RE_SUPER, '$2').replace(RE_DIGIT, '$2'))
    .join('')
    .replace(/\s/g, '').length;
}

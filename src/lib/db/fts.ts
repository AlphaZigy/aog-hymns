/**
 * FTS5 query construction. Kept free of any native import so it can be unit
 * tested directly — this is the function standing between raw user input and
 * the query planner, so it is worth testing hard.
 */

/**
 * Turns raw user input into a safe FTS5 MATCH expression, or null if the input
 * contains nothing searchable.
 *
 * FTS5 treats `"` `*` `:` `-` `(` `^` and the bare words AND/OR/NOT as syntax.
 * The hymn corpus is full of apostrophes ("okwenyon'"), so passing user text
 * through unquoted is both a crash and an injection risk. Every token is
 * therefore reduced to letters and digits and re-quoted.
 *
 * Only the final token gets a prefix wildcard, so results narrow as the user
 * types without matching mid-word on every term.
 */
export function toMatchExpression(raw: string): string | null {
  const tokens = raw
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);

  if (tokens.length === 0) return null;

  return tokens
    .map((t, i) => (i === tokens.length - 1 ? `"${t}"*` : `"${t}"`))
    .join(' AND ');
}

/** True when the query should be treated as a hymn number lookup first. */
export function isNumberQuery(raw: string): boolean {
  return /^\d+$/.test(raw.trim());
}

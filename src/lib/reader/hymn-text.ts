import type { Verse } from '@/lib/db/repository';

/**
 * Lays a hymn out as one string, for the single selectable Text that renders
 * it (see `HymnText.tsx`). Kept free of React Native so the arithmetic that
 * places the chorus rules can be tested directly.
 */

export type HymnPiece = {
  text: string;
  kind: 'label' | 'body' | 'gap';
  chorus: boolean;
};

export type HymnLayout = {
  pieces: HymnPiece[];
  /** Character ranges, [start, end), each covering one chorus's label and body. */
  choruses: [start: number, end: number][];
  length: number;
};

/**
 * Spans cannot carry margins, so the spacing blocks used to give is written
 * into the string: the verse number on a line of its own, and one blank line
 * between verses.
 */
export function composeHymn(verses: readonly Verse[], showNumbers: boolean): HymnLayout {
  const pieces: HymnPiece[] = [];
  const choruses: [number, number][] = [];
  let length = 0;

  const push = (piece: HymnPiece) => {
    pieces.push(piece);
    length += piece.text.length;
  };

  verses.forEach((verse, i) => {
    if (i > 0) push({ text: '\n\n', kind: 'gap', chorus: false });

    const chorus = verse.kind === 'chorus';
    const start = length;
    if (showNumbers && verse.label) {
      push({ text: `${chorus ? verse.label.toUpperCase() : verse.label}\n`, kind: 'label', chorus });
    }
    push({ text: verse.body, kind: 'body', chorus });
    if (chorus) choruses.push([start, length]);
  });

  return { pieces, choruses, length };
}

/** The subset of React Native's `TextLayoutLine` this needs. */
export type TextLine = { text: string; y: number; height: number };

export type Rule = { top: number; height: number };

/**
 * Where each chorus's rule goes, from the lines the text actually wrapped into.
 *
 * Both platforms report lines as consecutive slices of the rendered string, so
 * walking their lengths maps each line back to a character range. If the
 * lengths do not add up to the string, the mapping cannot be trusted and no
 * rule is drawn — a missing rule is better than one beside the wrong verse.
 */
export function chorusRules(
  lines: readonly TextLine[],
  layout: Pick<HymnLayout, 'choruses' | 'length'>,
): Rule[] {
  if (layout.choruses.length === 0) return [];
  const total = lines.reduce((n, line) => n + line.text.length, 0);
  if (total !== layout.length) return [];

  const rules: Rule[] = [];
  for (const [start, end] of layout.choruses) {
    let top = Infinity;
    let bottom = -Infinity;
    let pos = 0;
    for (const line of lines) {
      const from = pos;
      pos += line.text.length;
      // Skip lines wholly outside the chorus, and the blank line before it.
      if (pos <= start || from >= end || line.text.trim() === '') continue;
      top = Math.min(top, line.y);
      bottom = Math.max(bottom, line.y + line.height);
    }
    if (top < bottom) rules.push({ top, height: bottom - top });
  }
  return rules;
}

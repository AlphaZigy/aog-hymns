/**
 * @jest-environment node
 */
import { chorusRules, composeHymn, type TextLine } from '@/lib/reader/hymn-text';
import type { Verse } from '@/lib/db/repository';

const verses: Verse[] = [
  { ordinal: 1, kind: 'verse', label: '1', body: 'Abatwana abenkosi\nKabanazo izingozi' },
  { ordinal: 2, kind: 'chorus', label: 'Chorus', body: 'Sing it again\nAnd again' },
  { ordinal: 3, kind: 'verse', label: '2', body: 'Last verse' },
];

const text = (showNumbers: boolean) =>
  composeHymn(verses, showNumbers)
    .pieces.map((p) => p.text)
    .join('');

/** Splits a string into lines the way the platforms report them: newline kept on the line it ends. */
const linesOf = (s: string, height = 30): TextLine[] =>
  s.split(/(?<=\n)/).map((t, i) => ({ text: t, y: i * height, height }));

describe('composeHymn', () => {
  it('puts every verse in one string, numbers on their own line, a blank line between', () => {
    expect(text(true)).toBe(
      '1\nAbatwana abenkosi\nKabanazo izingozi\n\nCHORUS\nSing it again\nAnd again\n\n2\nLast verse',
    );
  });

  it('leaves the numbers out when they are switched off', () => {
    expect(text(false)).toBe(
      'Abatwana abenkosi\nKabanazo izingozi\n\nSing it again\nAnd again\n\nLast verse',
    );
  });

  it('records each chorus as the range that covers its label and body', () => {
    const layout = composeHymn(verses, true);
    const full = text(true);
    expect(layout.length).toBe(full.length);
    expect(layout.choruses.map(([s, e]) => full.slice(s, e))).toEqual([
      'CHORUS\nSing it again\nAnd again',
    ]);
  });
});

describe('chorusRules', () => {
  it('spans exactly the lines the chorus occupies', () => {
    const layout = composeHymn(verses, true);
    // Lines: 0 "1", 1-2 verse, 3 blank, 4 "CHORUS", 5-6 chorus body, 7 blank, 8-9 last verse.
    expect(chorusRules(linesOf(text(true)), layout)).toEqual([{ top: 4 * 30, height: 3 * 30 }]);
  });

  it('follows the text when a long line wraps', () => {
    const layout = composeHymn(verses, false);
    const lines = linesOf(text(false));
    // Wrap "Sing it again\n" (line 3) across two visual lines.
    lines.splice(3, 1, { text: 'Sing it ', y: 90, height: 30 }, { text: 'again\n', y: 120, height: 30 });
    const shifted = lines.map((l, i) => ({ ...l, y: i * 30 }));
    expect(chorusRules(shifted, layout)).toEqual([{ top: 90, height: 90 }]);
  });

  it('draws nothing when the reported lines do not add up to the text', () => {
    const layout = composeHymn(verses, true);
    const lines = linesOf(text(true)).slice(1);
    expect(chorusRules(lines, layout)).toEqual([]);
  });

  it('draws nothing for a hymn without a chorus', () => {
    const layout = composeHymn([verses[0]!], true);
    expect(chorusRules(linesOf('1\nAbatwana abenkosi\nKabanazo izingozi'), layout)).toEqual([]);
  });
});

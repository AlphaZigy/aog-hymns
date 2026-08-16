/**
 * @jest-environment node
 *
 * Tests for the content parser. This is the code that decides what a
 * congregation reads, so a regression here is worse than a crash: it is silent.
 */
import { parseBody, census, detectLanguage, cleanLine } from '../scripts/parse-verses.mjs';

type Block = { ordinal: number; kind: string; label: string | null; body: string };

describe('verse markers', () => {
  it('splits on "1." style numbering', () => {
    const out: Block[] = parseBody('1. First line\nsecond line\n2. Third line');
    expect(out.map((b) => b.label)).toEqual(['1', '2']);
    expect(out[0]!.body).toBe('First line\nsecond line');
  });

  // The AOG mission songs delimit the number with a tab rather than a full stop.
  it('splits on "1<tab>" style numbering', () => {
    const raw = '\n1\tIf you believe and I believe\n\tAnd we together pray\n\n2\tAnd Africa must be saved';
    const out: Block[] = parseBody(raw);
    expect(out.map((b) => b.label)).toEqual(['1', '2']);
    expect(out[0]!.body).toBe('If you believe and I believe\nAnd we together pray');
    expect(out[1]!.body).toBe('And Africa must be saved');
  });

  it('splits on superscript numbering', () => {
    const out: Block[] = parseBody('¹  First\n²  Second');
    expect(out.map((b) => b.label)).toEqual(['1', '2']);
  });

  it('handles a hymn that mixes superscript and plain numbering', () => {
    const out: Block[] = parseBody('¹  One\n²  Two\n3. Three\n4. Four');
    expect(out.map((b) => b.label)).toEqual(['1', '2', '3', '4']);
  });

  it('recognises a chorus and marks its kind', () => {
    const out: Block[] = parseBody('1. Verse one\nChorus:\nSing it again');
    expect(out.map((b) => b.kind)).toEqual(['verse', 'chorus']);
    expect(out[1]!.label).toBe('Chorus');
    expect(out[1]!.body).toBe('Sing it again');
  });

  it('treats text before any marker as an opening verse, and says so', () => {
    const notes: string[] = [];
    const out: Block[] = parseBody('Africa Back To God\nWe are singing', (n: string) => { notes.push(n); });
    expect(out).toHaveLength(1);
    expect(out[0]!.body).toBe('Africa Back To God\nWe are singing');
    expect(notes).toEqual(['body opens without a verse marker']);
  });

  it('numbers ordinals by position even when the printed labels are irregular', () => {
    const out: Block[] = parseBody('1. a\n5. b\n6. c');
    expect(out.map((b) => b.ordinal)).toEqual([1, 2, 3]);
    expect(out.map((b) => b.label)).toEqual(['1', '5', '6']);
  });

  it('drops blocks that would be empty', () => {
    const out: Block[] = parseBody('1. a\n\n2.\n\n3. c');
    expect(out.map((b) => b.body)).toEqual(['a', 'c']);
  });
});

describe('layout stripping', () => {
  it('removes tab indentation and collapses runs of spaces', () => {
    expect(cleanLine('\t\t\tKabanazo   izingozi,')).toBe('Kabanazo izingozi,');
  });

  it('removes non-breaking spaces', () => {
    expect(cleanLine('Nkosi yami')).toBe('Nkosi yami');
  });

  it('leaves no tab characters in any parsed body', () => {
    const out: Block[] = parseBody('1. a\n\t\t\tb\n\t\t\tc');
    expect(out[0]!.body).not.toMatch(/\t/);
  });
});

describe('census', () => {
  it('is symmetric across marker extraction, so a clean parse loses nothing', () => {
    const raw = '1. Abatwana abenkosi\n\t\t\tKabanazo izingozi\n2. Oyinkosi yaphezulu';
    const parsed: Block[] = parseBody(raw);
    expect(census(parsed.map((b) => b.body).join('\n'))).toBe(census(raw));
  });

  it('notices when text is genuinely dropped', () => {
    expect(census('1. one two three')).not.toBe(census('1. one two'));
  });
});

describe('language detection', () => {
  const shona =
    'Tichaimba zuva iro, tichiona She wouya. Imbirai, farirai, wouya she wedu. ' +
    'Nyika yedu ichafara. Ndudzi dzose dzichamira. Mwari wedu.';
  const zulu =
    "Abatwana abenkosi, kabanazo izingozi, bahlez' okwenyon' endlini, nenkanyezi ezulwini.";

  it('detects chiShona from distinctive markers', () => {
    expect(detectLanguage(shona, 'zu')).toBe('sn');
  });

  it('leaves isiZulu at the collection default', () => {
    expect(detectLanguage(zulu, 'zu')).toBe('zu');
  });

  /**
   * Regression guard. A scripted edit once replaced the `\b` escape in this
   * pattern with a literal backspace character, which matched nothing — every
   * hymn silently fell back to the default language, and grep could not see it.
   */
  it('anchors markers on word boundaries', () => {
    // "ndi" is a marker; it must not match inside an unrelated word.
    expect(detectLanguage('bandindi kwandi vandi mwandi ishandi kutindi', 'zu')).toBe('zu');
  });

  it('needs several distinct markers, not one repeated', () => {
    expect(detectLanguage('mwari mwari mwari mwari mwari mwari mwari', 'zu')).toBe('zu');
  });

  it('falls back for text with nothing recognisable', () => {
    expect(detectLanguage('the quick brown fox', 'en')).toBe('en');
  });
});

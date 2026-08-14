import { toMatchExpression, isNumberQuery } from '@/lib/db/fts';

describe('toMatchExpression', () => {
  it('quotes every token and prefix-matches only the last', () => {
    expect(toMatchExpression('nkosi yami')).toBe('"nkosi" AND "yami"*');
  });

  it('returns null when there is nothing searchable', () => {
    expect(toMatchExpression('')).toBeNull();
    expect(toMatchExpression('   ')).toBeNull();
    expect(toMatchExpression('***')).toBeNull();
    expect(toMatchExpression('-')).toBeNull();
  });

  // The hymn corpus is full of elided apostrophes, and FTS5 would otherwise
  // read them as syntax.
  it('strips apostrophes common in isiZulu text', () => {
    expect(toMatchExpression("okwenyon' endlini")).toBe('"okwenyon" AND "endlini"*');
    expect(toMatchExpression("Bahlez'")).toBe('"bahlez"*');
  });

  it('neutralises FTS5 operators rather than passing them through', () => {
    // Bare AND/OR/NOT and column filters must not survive as syntax.
    expect(toMatchExpression('nkosi OR yami')).toBe('"nkosi" AND "or" AND "yami"*');
    expect(toMatchExpression('title:nkosi')).toBe('"title" AND "nkosi"*');
    expect(toMatchExpression('nkosi NEAR/2 yami')).toBe(
      '"nkosi" AND "near" AND "2" AND "yami"*',
    );
  });

  it('survives a quote-injection attempt', () => {
    expect(toMatchExpression('" OR 1=1 --')).toBe('"or" AND "1" AND "1"*');
  });

  it('keeps digits, which hymn numbers need', () => {
    expect(toMatchExpression('16A')).toBe('"16a"*');
  });

  it('handles unicode letters outside ASCII', () => {
    expect(toMatchExpression('Nkosi éló')).toBe('"nkosi" AND "éló"*');
  });
});

describe('isNumberQuery', () => {
  it('recognises a plain hymn number', () => {
    expect(isNumberQuery('137')).toBe(true);
    expect(isNumberQuery('  60 ')).toBe(true);
  });

  it('rejects anything else', () => {
    expect(isNumberQuery('16A')).toBe(false);
    expect(isNumberQuery('nkosi')).toBe(false);
    expect(isNumberQuery('')).toBe(false);
  });
});

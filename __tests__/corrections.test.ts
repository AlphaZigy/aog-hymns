import { correctionUrl, staysInApp } from '@/lib/system/corrections';

/**
 * These pin the app to the website's route shape. The site addresses a hymn as
 * /hymnal/corrections/<collection>/<number>; if that ever changes, this fails
 * here rather than sending a reader to a 404 from inside the app.
 */
describe('correctionUrl', () => {
  it('points at the hymn being read', () => {
    expect(correctionUrl({ collection: 'aog-hymnal', number: '60' })).toBe(
      'https://www.aogzim.org.zw/hymnal/corrections/aog-hymnal/60',
    );
  });

  it('keeps the collection, because the numbering restarts', () => {
    // Mission song 1 and hymn 1 are different songs with the same number.
    expect(correctionUrl({ collection: 'mission-songs', number: '1' })).not.toBe(
      correctionUrl({ collection: 'aog-hymnal', number: '1' }),
    );
  });

  it('falls back to the index when no hymn is given', () => {
    expect(correctionUrl()).toBe('https://www.aogzim.org.zw/hymnal/corrections');
  });

  it('escapes anything that would break the path', () => {
    expect(correctionUrl({ collection: 'aog-hymnal', number: '60 a/b' })).toBe(
      'https://www.aogzim.org.zw/hymnal/corrections/aog-hymnal/60%20a%2Fb',
    );
  });

  it('is https, so the correction is not typed over a plain connection', () => {
    expect(correctionUrl()).toMatch(/^https:\/\//);
  });
});

/**
 * The correction form opens inside the app. Only the church site may load
 * there; anything else it links to goes to the phone's browser, so the screen
 * can never turn into a general browser under the app's name.
 */
describe('staysInApp', () => {
  it('keeps the correction form inside the app', () => {
    expect(staysInApp(correctionUrl({ collection: 'aog-hymnal', number: '60' }))).toBe(true);
    expect(staysInApp('https://aogzim.org.zw/hymnal/corrections/thanks')).toBe(true);
  });

  it('sends other sites to the browser', () => {
    expect(staysInApp('https://facebook.com/aogzim')).toBe(false);
    expect(staysInApp('https://www.aogzim.org.zw.evil.example/')).toBe(false);
  });

  it('refuses plain http and other schemes', () => {
    expect(staysInApp('http://www.aogzim.org.zw/hymnal/corrections')).toBe(false);
    expect(staysInApp('mailto:hymns@aogzim.org.zw')).toBe(false);
    expect(staysInApp('not a url')).toBe(false);
  });
});

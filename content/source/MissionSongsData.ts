/**
 * AOG mission songs.
 *
 * Source of truth for the `mission-songs` collection. Edit here, then run
 * `npm run content:build` — it will refuse anything it cannot parse cleanly.
 *
 * Verse numbers may be written as "1." or as "1<tab>"; both are understood.
 * Lines are plain: no tab indentation is needed, and any that appear are
 * treated as layout and stripped.
 */
const MissionSongsData = [
  {
    key: '1',
    title: 'Africa Back To God',
    number: '1',
    song:
      '\nAfrica Back To God\n' +
      'We are singing\n' +
      'Africa Back To God\n' +
      'We are bringing\n' +
      'We are singing\n' +
      'We are bringing\n' +
      'Africa Back To God.\n',
  },
  {
    key: '2',
    title: 'If You Believe And I Believe',
    number: '2',
    song:
      '\n1. If you believe and I believe\n' +
      'And we together pray\n' +
      'The Holy Spirit must come down\n' +
      'And Africa must be saved\n' +
      '\n2. And Africa must be saved ×2\n' +
      'The Holy Spirit must come down\n' +
      'And Africa must be saved\n',
  },
];

export default MissionSongsData;

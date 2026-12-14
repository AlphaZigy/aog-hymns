/**
 * The hymn-correction form on aogzim.org.zw.
 *
 * The form lives on the website and is shown inside the app, on its own screen
 * under the app's own header (`app/report.tsx`), so reporting a mistake feels
 * like part of the hymnal rather than a trip to somewhere else. The hymnal
 * itself still ships inside the bundle and works with no network at all; this
 * one screen is the only thing that needs a connection.
 */

const SITE = 'https://www.aogzim.org.zw';
const SITE_HOSTS = new Set(['aogzim.org.zw', 'www.aogzim.org.zw']);

/**
 * The address of one hymn's correction page.
 *
 * The site addresses hymns by collection and number rather than by the
 * internal `aog-hymnal:60` id, so this URL can be typed, shared and read out.
 */
export function correctionUrl(song?: { collection: string; number: string }) {
  if (!song) return `${SITE}/hymnal/corrections`;
  return `${SITE}/hymnal/corrections/${encodeURIComponent(song.collection)}/${encodeURIComponent(song.number)}`;
}

/**
 * Whether a page may open inside the app's correction screen.
 *
 * Only the church site, and only over https. Anything else the form links to
 * — a social profile, a map — goes to the phone's browser, so the in-app
 * screen can never become a general-purpose browser with the app's name on it.
 */
export function staysInApp(url: string): boolean {
  if (url === 'about:blank') return true;
  try {
    const { protocol, hostname } = new URL(url);
    return protocol === 'https:' && SITE_HOSTS.has(hostname);
  } catch {
    return false;
  }
}

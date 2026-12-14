/**
 * @jest-environment node
 */
import type { ExpoConfig } from 'expo/config';

type AppConfig = ((ctx: { config: ExpoConfig }) => ExpoConfig) & {
  buildNumberFor: (version: string) => number;
};

const appConfig = jest.requireActual<AppConfig>('../app.config.js');
const appJson = jest.requireActual<{ expo: ExpoConfig }>('../app.json');
const { buildNumberFor } = appConfig;

/**
 * The build number is derived from the version, so these pin the one property
 * the stores enforce: every new version must carry a higher number than the
 * last, or the upload is rejected.
 */
describe('build numbers', () => {
  it('rises with every version, in release order', () => {
    const releases = ['1.0.0', '1.0.1', '1.0.9', '1.0.10', '1.0.999', '1.1.0', '1.999.999', '2.0.0'];
    const numbers = releases.map(buildNumberFor);
    const sorted = [...numbers].sort((a, b) => a - b);
    expect(numbers).toEqual(sorted);
    expect(new Set(numbers).size).toBe(releases.length);
  });

  it('carries on from versionCode 10, the last build EAS numbered itself', () => {
    expect(buildNumberFor('1.0.0')).toBe(10);
    expect(buildNumberFor('1.0.1')).toBe(11);
  });

  it('gives both platforms the number for the version in app.json', () => {
    const resolved = appConfig({ config: appJson.expo });
    const expected = buildNumberFor(appJson.expo.version!);
    expect(resolved.version).toBe(appJson.expo.version);
    expect(resolved.android?.versionCode).toBe(expected);
    expect(resolved.ios?.buildNumber).toBe(String(expected));
  });

  it('refuses a version it could not order', () => {
    expect(() => buildNumberFor('1.0')).toThrow();
    expect(() => buildNumberFor('1.0.1000')).toThrow();
    expect(() => buildNumberFor('0.9.0')).toThrow();
  });
});

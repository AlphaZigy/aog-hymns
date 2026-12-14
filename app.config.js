/**
 * app.json holds the configuration. This file only derives the store build
 * numbers from its version.
 *
 * `eas build` with the production profiles bumps the patch of `expo.version`
 * in app.json on every build (`autoIncrement: "version"` in eas.json). The
 * stores also need a build number that rises every time — Play rejects an
 * upload that reuses a versionCode — and rather than keep a second counter in
 * step, it is computed from the version:
 *
 *   1.0.1 -> 11    1.0.5 -> 15    1.2.0 -> 2010    2.0.0 -> 1000010
 *
 * It carries on from where EAS's own counter stopped: 1.0.0 was last uploaded
 * as versionCode 10. A higher version always gives a higher number, as long as
 * minor and patch stay below 1000.
 */
const LAST_EAS_VERSION_CODE = 10;

function buildNumberFor(version) {
  const match = /^(\d+)\.(\d+)\.(\d+)$/.exec(version ?? '');
  if (!match) {
    throw new Error(`expo.version in app.json must be MAJOR.MINOR.PATCH, got "${version}".`);
  }
  const [major, minor, patch] = match.slice(1).map(Number);
  if (major < 1 || minor > 999 || patch > 999) {
    throw new Error(
      `expo.version "${version}": major must be at least 1, minor and patch below 1000.`,
    );
  }
  return LAST_EAS_VERSION_CODE + (major - 1) * 1_000_000 + minor * 1_000 + patch;
}

module.exports = ({ config }) => {
  const buildNumber = buildNumberFor(config.version);
  return {
    ...config,
    android: { ...config.android, versionCode: buildNumber },
    ios: { ...config.ios, buildNumber: String(buildNumber) },
  };
};

module.exports.buildNumberFor = buildNumberFor;

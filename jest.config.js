const path = require('node:path');
const preset = require('jest-expo/jest-preset');

/**
 * Where `expo` resolved its own copy of expo-modules-core.
 *
 * From SDK 58 the expo packages import it through `expo`, so npm is free to
 * nest it under node_modules/expo rather than hoist it — but jest-expo's setup
 * still requires it by bare name from the top level. Resolving it through
 * `expo` works whichever layout the install produced.
 */
const modulesCore = path.dirname(
  require.resolve('expo-modules-core/package.json', {
    paths: [path.dirname(require.resolve('expo/package.json'))],
  }),
);

/** @type {import('jest').Config} */
module.exports = {
  ...preset,
  transform: {
    ...preset.transform,
    // The preset's JS pattern is `\.[jt]sx?$`, which does not match `.mjs`.
    // The build scripts are ESM `.mjs`, and their parser is unit tested.
    '^.+\\.mjs$': ['babel-jest', { caller: { name: 'metro', bundler: 'metro', platform: 'ios' } }],
  },
  moduleFileExtensions: ['ts', 'tsx', 'js', 'jsx', 'mjs', 'json', 'node'],
  moduleNameMapper: {
    '^@/(.*)$': '<rootDir>/src/$1',
    '^expo-modules-core$': modulesCore,
    '^expo-modules-core/(.*)$': `${modulesCore}/$1`,
  },
  transformIgnorePatterns: [
    'node_modules/(?!((jest-)?react-native|@react-native(-community)?|expo(nent)?|@expo(nent)?/.*|@expo-google-fonts/.*|react-navigation|@react-navigation/.*|@sentry/react-native|native-base|react-native-svg|@shopify/flash-list))',
  ],
  testPathIgnorePatterns: ['/node_modules/', '/.expo/'],
  collectCoverageFrom: ['src/**/*.{ts,tsx}', 'scripts/*.mjs', '!src/**/*.d.ts'],
};

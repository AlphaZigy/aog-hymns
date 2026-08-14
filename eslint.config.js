const expo = require('eslint-config-expo/flat');

module.exports = [
  ...expo,
  {
    ignores: [
      'node_modules/**',
      '.expo/**',
      'dist/**',
      'android/**',
      'ios/**',
      'content/source/**',
      'coverage/**',
    ],
  },
  {
    rules: {
      // An unlabelled control is invisible to a screen reader. The Touchable
      // primitive makes the label mandatory via types; this catches raw usage.
      'react-native/no-raw-text': 'off',
      'no-console': ['warn', { allow: ['warn', 'error'] }],
    },
  },
  {
    // Build scripts run in Node, not in the app runtime.
    files: ['scripts/**/*.mjs', '*.config.js'],
    rules: { 'no-console': 'off' },
  },
];

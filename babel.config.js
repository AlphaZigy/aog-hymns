module.exports = function (api) {
  api.cache(true);
  return {
    presets: [['babel-preset-expo', { reactCompiler: true }]],
    plugins: [
      // Must stay last: Reanimated's worklet transform rewrites function bodies
      // and expects to see the final AST.
      'react-native-worklets/plugin',
    ],
  };
};

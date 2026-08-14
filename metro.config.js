const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// The prebuilt hymnal ships as a binary asset, not as JS. Metro has to be told
// that .db is an asset extension or `require()` on it resolves to nothing.
config.resolver.assetExts.push('db');

module.exports = config;

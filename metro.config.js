const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);
// The bundled hanzi.sqlite is loaded as an asset.
config.resolver.assetExts.push('sqlite');

module.exports = config;

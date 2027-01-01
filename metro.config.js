const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);
// Needed only for the browser preview: SQLite runs there as WebAssembly in a worker.
config.resolver.assetExts.push('wasm');
config.server.enhanceMiddleware = (middleware) => (req, res, next) => {
  res.setHeader('Cross-Origin-Embedder-Policy', 'credentialless');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  return middleware(req, res, next);
};
module.exports = config;

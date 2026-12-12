/** @file babel.config.js — Babel configuration for the Expo app and the Jest test runs. */

/**
 * Returns the Babel configuration used by Metro and babel-jest.
 * @param {{ cache: (value: boolean) => void }} api Babel config API (used for caching).
 */
module.exports = function babelConfig(api) {
  api.cache(true);
  return { presets: ['babel-preset-expo'] };
};

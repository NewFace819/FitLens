const path = require('path');
const fs = require('fs');
const { getDefaultConfig, mergeConfig } = require('@react-native/metro-config');

const nodeModulesPath = fs.existsSync(path.resolve(__dirname, 'node_modules'))
  ? fs.realpathSync(path.resolve(__dirname, 'node_modules'))
  : path.resolve(__dirname, 'node_modules');

/**
 * Metro configuration
 * https://reactnative.dev/docs/metro
 *
 * The pure-JS models (workouts, schedule, drafts, shared enums) live in ../prototype and are
 * shared with the browser prototype so there is one source of truth. Metro must be allowed to
 * read that folder.
 *
 * @type {import('@react-native/metro-config').MetroConfig}
 */
const config = {
  watchFolders: [
    path.resolve(__dirname, '../prototype'),
    nodeModulesPath,
  ],
  resolver: {
    nodeModulesPaths: [
      path.resolve(__dirname, 'node_modules'),
      nodeModulesPath,
    ],
  },
};

module.exports = mergeConfig(getDefaultConfig(__dirname), config);

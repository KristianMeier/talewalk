// Same rules as metro.config.js: './x.js' inside packages/*/src is './x.ts', and bare imports from
// there resolve from this app's node_modules.
const path = require('path');
const baseResolver = require('@react-native/jest-preset/jest/resolver.js');

const appRoot = path.resolve(__dirname, '..');
const packages = path.resolve(__dirname, '../../../packages');

module.exports = (request, options) => {
  const fromPackages = !path.relative(packages, options.basedir).startsWith('..');
  if (fromPackages && request.startsWith('.') && request.endsWith('.js')) {
    return baseResolver(request.slice(0, -3), options);
  }
  if (fromPackages && !request.startsWith('.') && !path.isAbsolute(request)) {
    return baseResolver(request, { ...options, basedir: appRoot });
  }
  return baseResolver(request, options);
};

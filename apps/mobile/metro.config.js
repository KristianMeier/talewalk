// apps/mobile is not an npm workspace: React Native must not share hoisted node_modules. The
// shared packages are consumed as TypeScript source; NodeNext './x.js' imports become './x.ts',
// and their bare imports (zod/mini) resolve from this app's own node_modules.
const path = require('path');
const { getDefaultConfig } = require('expo/metro-config');

const projectRoot = __dirname;
const packages = path.resolve(projectRoot, '../../packages');
const sources = {
  '@talewalk/shared': path.join(packages, 'shared/src'),
  '@talewalk/game-art': path.join(packages, 'game-art/src'),
};

const config = getDefaultConfig(projectRoot);
config.watchFolders = [...(config.watchFolders ?? []), ...Object.values(sources)];

const inside = (file, dir) => {
  const rel = path.relative(dir, file);
  return rel !== '' && !rel.startsWith('..') && !path.isAbsolute(rel);
};

config.resolver.resolveRequest = (context, name, platform) => {
  if (sources[name]) {
    return { type: 'sourceFile', filePath: path.join(sources[name], 'index.ts') };
  }
  const origin = context.originModulePath;
  if (origin && Object.values(sources).some((dir) => inside(origin, dir))) {
    if (name.startsWith('.')) {
      return context.resolveRequest(context, name.replace(/\.js$/, ''), platform);
    }
    return context.resolveRequest(
      { ...context, originModulePath: path.join(projectRoot, 'package.json') },
      name,
      platform,
    );
  }
  return context.resolveRequest(context, name, platform);
};

module.exports = config;

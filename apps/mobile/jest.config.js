module.exports = {
  preset: 'jest-expo',
  roots: ['<rootDir>/src'],
  testTimeout: 30000,
  resolver: '<rootDir>/jest/resolver.js',
  setupFiles: ['<rootDir>/jest/native-mocks.js'],
  moduleNameMapper: {
    '^@/(.*)$': '<rootDir>/src/$1',
    '^@talewalk/shared$': '<rootDir>/../../packages/shared/src/index.ts',
    '^@talewalk/game-art$': '<rootDir>/../../packages/game-art/src/index.ts',
    '^zod/mini$': require.resolve('zod/mini', { paths: [__dirname] }),
  },
};

/** @type {import('ts-jest').JestConfigWithTSJest} */
module.exports = {
  testEnvironment: 'jsdom',
  roots: ['<rootDir>/src/demo'],
  testMatch: ['<rootDir>/src/demo/restaurant/__tests__/**/*.test.ts?(x)'],
  setupFilesAfterEnv: ['<rootDir>/jest.setup.ts'],
  transform: {
    '^.+\\.tsx?$': [
      'ts-jest',
      {
        tsconfig: {
          jsx: 'react-jsx',
          module: 'commonjs',
          moduleResolution: 'node',
          esModuleInterop: true,
          target: 'ES2020',
          lib: ['ES2020', 'DOM', 'DOM.Iterable'],
          strict: true,
          isolatedModules: true,
          types: ['jest', 'node'],
        },
      },
    ],
  },
  // The legacy Enzyme suite under __tests__/ is unmigrated and does not run.
  testPathIgnorePatterns: ['<rootDir>/node_modules/', '<rootDir>/__tests__/', '<rootDir>/demo/'],
}

module.exports = {
  testEnvironment: 'jsdom',
  snapshotFormat: { escapeString: true, printBasicPrototype: true },
  setupFilesAfterEnv: ['<rootDir>/config/jest-setup.js'],
  moduleDirectories: ['node_modules', '<rootDir>/src', '<rootDir>/__tests__'],
  moduleFileExtensions: ['ts', 'tsx', 'js', 'jsx', 'json'],
  moduleNameMapper: {
    '\\.(css|scss|sass)$': '<rootDir>/config/style-mock.js'
  },
  testMatch: ['<rootDir>/__tests__/**/*.js'],
  testPathIgnorePatterns: [
    '/node_modules/',
    '<rootDir>/__tests__/test-utility/',
    '<rootDir>/__tests__/components/Headers/defaultHeaders.js'
  ]
}

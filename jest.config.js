// Jest configuration for NodeFlow backend
module.exports = {
  testEnvironment: 'node',
  roots: ['<rootDir>/backend'],
  testMatch: [
    '**/__tests__/**/*.js',
    '**/*.test.js',
    '**/*.spec.js',
  ],
  testPathIgnorePatterns: [
    '/node_modules/',
    '/frontend/',
  ],
  // Handle ESM modules
  transform: {},
  moduleNameMapper: {
    // Mock node-fetch for tests to avoid ESM issues
    '^node-fetch$': '<rootDir>/backend/test/__mocks__/node-fetch.js',
  },
  // Ignore dynamic import errors from node files
  modulePathIgnorePatterns: [],
  collectCoverageFrom: [
    'backend/**/*.js',
    '!backend/test/**',
    '!backend/**/*.test.js',
    '!backend/**/*.spec.js',
  ],
  coverageDirectory: 'coverage',
  coverageReporters: ['text', 'lcov', 'html'],
  coverageThreshold: {
    global: {
      branches: 30,
      functions: 30,
      lines: 30,
      statements: 30,
    },
  },
  setupFilesAfterEnv: ['<rootDir>/backend/test/jest.setup.js'],
  testTimeout: 30000,
  verbose: true,
  forceExit: false,
  detectOpenHandles: false, // Keep false by default; enable via CLI when needed
  // Suppress console output during tests
  silent: false,
};

/**
 * Jest Setup for NodeFlow Backend Tests
 * This file runs before each test file
 */

// Set test environment
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-jwt-secret-for-testing-only';
process.env.CREDENTIAL_SECRET_KEY = 'test-credential-key-32chars!!';

// Increase timeout for async operations
jest.setTimeout(30000);

// Mock dynamic imports for node-fetch (used by some nodes)
jest.mock('node-fetch', () => {
  const mockFetch = jest.fn(() =>
    Promise.resolve({
      ok: true,
      status: 200,
      json: () => Promise.resolve({ success: true }),
      text: () => Promise.resolve('{"success": true}'),
    }),
  );
  return mockFetch;
});

// Global test utilities
global.testUtils = {
  // Create a mock workflow
  createMockWorkflow: (overrides = {}) => ({
    id: 'test-workflow-' + Date.now(),
    name: 'Test Workflow',
    nodes: [],
    connections: [],
    ...overrides,
  }),

  // Create a mock node
  createMockNode: (type, overrides = {}) => ({
    id: 'test-node-' + Date.now(),
    type,
    position: { x: 0, y: 0 },
    data: {
      name: `Test ${type}`,
      config: {},
    },
    ...overrides,
  }),

  // Create a mock execution context
  createMockContext: () => ({
    executionId: 'test-exec-' + Date.now(),
    userId: 'test-user',
    workflowId: 'test-workflow',
    startTime: Date.now(),
  }),

  // Wait helper (use with real timers only)
  wait: (ms) => new Promise(resolve => setTimeout(resolve, ms)),

  // Advance timers helper
  advanceTimers: async (ms) => {
    if (jest.isMockFunction(setTimeout)) {
      jest.advanceTimersByTime(ms);
      return;
    }
    await new Promise(resolve => setTimeout(resolve, ms));
  },
};

// Cleanup after each test
afterEach(() => {
  if (jest.isMockFunction(setTimeout)) {
    jest.clearAllTimers();
  }
});

// Cleanup after all tests
afterAll(async () => {
  jest.useRealTimers();
  await new Promise(resolve => setTimeout(resolve, 100));
});

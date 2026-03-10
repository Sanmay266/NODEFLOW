/**
 * Mock for node-fetch
 * Used in Jest tests to avoid ESM issues
 */

const mockFetch = jest.fn((url, options = {}) => {
  // Default successful response
  return Promise.resolve({
    ok: true,
    status: 200,
    statusText: 'OK',
    headers: new Map([['content-type', 'application/json']]),
    json: () => Promise.resolve({ success: true, data: {} }),
    text: () => Promise.resolve('{"success": true}'),
    blob: () => Promise.resolve(new Blob()),
    arrayBuffer: () => Promise.resolve(new ArrayBuffer(0)),
  });
});

// Helper to set up mock responses
mockFetch.mockResponse = (data, options = {}) => {
  mockFetch.mockImplementationOnce(() =>
    Promise.resolve({
      ok: options.ok !== false,
      status: options.status || 200,
      statusText: options.statusText || 'OK',
      headers: new Map(Object.entries(options.headers || { 'content-type': 'application/json' })),
      json: () => Promise.resolve(data),
      text: () => Promise.resolve(typeof data === 'string' ? data : JSON.stringify(data)),
    }),
  );
};

// Helper to set up error responses
mockFetch.mockError = (error) => {
  mockFetch.mockImplementationOnce(() => Promise.reject(error));
};

// Reset mock between tests
mockFetch.resetMock = () => {
  mockFetch.mockClear();
  mockFetch.mockImplementation((url, options = {}) =>
    Promise.resolve({
      ok: true,
      status: 200,
      statusText: 'OK',
      headers: new Map([['content-type', 'application/json']]),
      json: () => Promise.resolve({ success: true, data: {} }),
      text: () => Promise.resolve('{"success": true}'),
    }),
  );
};

module.exports = mockFetch;
module.exports.default = mockFetch;

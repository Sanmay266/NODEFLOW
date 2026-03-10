# NodeFlow Testing Guide

This document describes the testing infrastructure and how to run tests for NodeFlow.

## Quick Start

```bash
# Run all tests
npm test

# Run backend tests only
npm run test:backend

# Run frontend tests only
npm run test:frontend

# Run tests with coverage
npm run test:backend:coverage
```

## Test Structure

```
nodeflow/
├── backend/
│   └── test/
│       ├── __tests__/           # Jest test files
│       │   ├── nodes/           # Node-specific tests
│       │   ├── routes/          # API route tests
│       │   ├── integration/     # Integration tests
│       │   ├── NodeFactory.test.js
│       │   ├── DataFlowEngine.test.js
│       │   └── CircuitBreakerService.test.js
│       └── jest.setup.js        # Jest configuration
├── frontend/
│   └── src/
│       └── **/*.test.js         # React component tests
├── jest.config.js               # Backend Jest config
└── codecov.yml                  # Coverage reporting config
```

## Backend Testing

### Running Tests

```bash
# Run all backend tests
npm run test:backend

# Run in watch mode (re-runs on file changes)
npm run test:backend:watch

# Run with coverage report
npm run test:backend:coverage

# Run specific test file
npx jest backend/test/__tests__/NodeFactory.test.js

# Run tests matching a pattern
npx jest --testNamePattern="SetNode"
```

### Writing Tests

Backend tests use Jest. Place test files in `backend/test/__tests__/`.

```javascript
// Example: backend/test/__tests__/MyService.test.js
const MyService = require('../../services/MyService');

describe('MyService', () => {
  let service;

  beforeEach(() => {
    service = new MyService();
  });

  it('should do something', () => {
    const result = service.doSomething();
    expect(result).toBe(expected);
  });

  it('should handle errors', async () => {
    await expect(service.badMethod()).rejects.toThrow('Error message');
  });
});
```

### Test Utilities

Global test utilities are available via `global.testUtils`:

```javascript
// Create mock workflow
const workflow = global.testUtils.createMockWorkflow({
  name: 'My Test Workflow',
});

// Create mock node
const node = global.testUtils.createMockNode('set', {
  data: { config: { mode: 'set', fields: { a: 1 } } },
});

// Wait helper
await global.testUtils.wait(100);
```

## Frontend Testing

### Running Tests

```bash
cd frontend

# Run tests in watch mode
npm test

# Run with coverage
npm run test:coverage

# Run specific test
npm test -- --testPathPattern="Sidebar"
```

### Writing Tests

Frontend tests use React Testing Library with Jest.

```javascript
// Example: src/components/MyComponent.test.js
import { render, screen, fireEvent } from '@testing-library/react';
import MyComponent from './MyComponent';

describe('MyComponent', () => {
  it('renders correctly', () => {
    render(<MyComponent />);
    expect(screen.getByText('Hello')).toBeInTheDocument();
  });

  it('handles click events', () => {
    const onClick = jest.fn();
    render(<MyComponent onClick={onClick} />);
    
    fireEvent.click(screen.getByRole('button'));
    expect(onClick).toHaveBeenCalled();
  });
});
```

## Code Quality

### Linting

```bash
# Lint backend
npm run lint

# Lint and fix
npm run lint:fix

# Lint frontend
cd frontend && npm run lint
```

### Formatting

```bash
# Format backend code
npm run format

# Check formatting
npm run format:check
```

## CI/CD Pipeline

The GitHub Actions workflow (`.github/workflows/ci.yml`) runs:

1. **Lint** - ESLint checks for both backend and frontend
2. **Backend Tests** - Jest tests with coverage
3. **Frontend Tests** - React tests with coverage
4. **Build** - Docker image build verification
5. **Security** - npm audit for vulnerabilities

### Running CI Locally

```bash
# Run the full CI check
npm run ci
```

## Coverage Thresholds

Current coverage thresholds (configured in `jest.config.js`):

| Metric | Threshold |
|--------|-----------|
| Branches | 50% |
| Functions | 50% |
| Lines | 50% |
| Statements | 50% |

## Test Categories

### Unit Tests
Test individual functions and classes in isolation.
- Location: `backend/test/__tests__/*.test.js`
- Focus: Single responsibility, mocked dependencies

### Integration Tests
Test multiple components working together.
- Location: `backend/test/__tests__/integration/`
- Focus: Data flow, API endpoints, database operations

### Component Tests (Frontend)
Test React components with user interactions.
- Location: `frontend/src/**/*.test.js`
- Focus: Rendering, user events, state changes

## Best Practices

1. **Test naming**: Use descriptive names that explain what's being tested
   ```javascript
   it('should filter items by status when status equals active', () => {});
   ```

2. **Arrange-Act-Assert**: Structure tests clearly
   ```javascript
   it('should calculate total', () => {
     // Arrange
     const items = [{ price: 10 }, { price: 20 }];
     
     // Act
     const total = calculateTotal(items);
     
     // Assert
     expect(total).toBe(30);
   });
   ```

3. **Test edge cases**: Empty arrays, null values, boundary conditions

4. **Mock external dependencies**: API calls, database, file system

5. **Keep tests fast**: Avoid unnecessary delays, use mocks

## Troubleshooting

### Tests timing out
Increase timeout in test file:
```javascript
jest.setTimeout(60000); // 60 seconds
```

### Module not found errors
Check that the path is correct relative to the test file location.

### Async test issues
Always use `async/await` or return promises:
```javascript
it('should fetch data', async () => {
  const data = await fetchData();
  expect(data).toBeDefined();
});
```

## Resources

- [Jest Documentation](https://jestjs.io/docs/getting-started)
- [React Testing Library](https://testing-library.com/docs/react-testing-library/intro/)
- [Supertest for API Testing](https://github.com/ladjs/supertest)

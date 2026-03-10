/**
 * Test Suite for New Nodes (Phase 3)
 * Tests all 10 newly added nodes
 */

const SlackNode = require('../services/nodes/SlackNode');
const DiscordNode = require('../services/nodes/DiscordNode');
const AirtableNode = require('../services/nodes/AirtableNode');
const NotionNode = require('../services/nodes/NotionNode');
const GitHubNode = require('../services/nodes/GitHubNode');
const JsonTransformNode = require('../services/nodes/JsonTransformNode');
const CodeNode = require('../services/nodes/CodeNode');
const SetNode = require('../services/nodes/SetNode');
const FilterNode = require('../services/nodes/FilterNode');
const SplitNode = require('../services/nodes/SplitNode');
const AggregateNode = require('../services/nodes/AggregateNode');

// Mock context for testing
class MockContext {
  constructor() {
    this.data = {};
  }

  getNodeCredentials(nodeId) {
    return null;
  }
}

// Test utilities
function createTestLogger() {
  return {
    log: (msg, data) => console.log(`[LOG] ${msg}`, data || ''),
    error: (msg, error) => console.error(`[ERROR] ${msg}`, error.message),
    warn: (msg, error) => console.warn(`[WARN] ${msg}`, error?.message || ''),
  };
}

// Test results tracker
const testResults = {
  passed: 0,
  failed: 0,
  tests: [],
};

function test(name, fn) {
  try {
    fn();
    testResults.passed++;
    testResults.tests.push({ name, status: 'PASS' });
    console.log(`✅ ${name}`);
  } catch (error) {
    testResults.failed++;
    testResults.tests.push({ name, status: 'FAIL', error: error.message });
    console.error(`❌ ${name}: ${error.message}`);
  }
}

async function asyncTest(name, fn) {
  try {
    await fn();
    testResults.passed++;
    testResults.tests.push({ name, status: 'PASS' });
    console.log(`✅ ${name}`);
  } catch (error) {
    testResults.failed++;
    testResults.tests.push({ name, status: 'FAIL', error: error.message });
    console.error(`❌ ${name}: ${error.message}`);
  }
}

// ============================================================================
// PROCESSOR NODES TESTS (No external dependencies)
// ============================================================================

console.log('\n📦 Testing Processor Nodes...\n');

// SetNode Tests
test('SetNode - Set mode creates new object', () => {
  const node = new SetNode('set-1', 'set', {
    mode: 'set',
    fields: { name: 'John', age: 30 },
  });
  node.logger = createTestLogger();
  
  const result = node.setFields({ oldData: 'ignored' });
  
  if (result.name !== 'John' || result.age !== 30) {
    throw new Error('Set mode failed');
  }
});

test('SetNode - Add mode merges fields', () => {
  const node = new SetNode('set-2', 'set', {
    mode: 'add',
    fields: { newField: 'value' },
  });
  node.logger = createTestLogger();
  
  const result = node.addFields({ existingField: 'existing' });
  
  if (!result.existingField || !result.newField) {
    throw new Error('Add mode failed');
  }
});

test('SetNode - Remove mode deletes fields', () => {
  const node = new SetNode('set-3', 'set', {
    mode: 'remove',
    fields: { fieldToRemove: true },
  });
  node.logger = createTestLogger();
  
  const result = node.removeFields({ fieldToRemove: 'value', keepThis: 'keep' });
  
  if (result.fieldToRemove || !result.keepThis) {
    throw new Error('Remove mode failed');
  }
});

// FilterNode Tests
test('FilterNode - Filter by field value', () => {
  const node = new FilterNode('filter-1', 'filter', {
    filterType: 'field',
    field: 'status',
    value: 'active',
  });
  node.logger = createTestLogger();
  
  const items = [
    { id: 1, status: 'active' },
    { id: 2, status: 'inactive' },
    { id: 3, status: 'active' },
  ];
  
  const result = node.filterByField(items);
  
  if (result.length !== 2) {
    throw new Error(`Expected 2 items, got ${result.length}`);
  }
});

test('FilterNode - Filter by condition', () => {
  const node = new FilterNode('filter-2', 'filter', {
    filterType: 'condition',
    condition: 'item.value > 10',
  });
  node.logger = createTestLogger();
  
  const items = [
    { value: 5 },
    { value: 15 },
    { value: 20 },
  ];
  
  const result = node.filterByCondition(items);
  
  if (result.length !== 2) {
    throw new Error(`Expected 2 items, got ${result.length}`);
  }
});

// SplitNode Tests
asyncTest('SplitNode - Split array into individual items', async () => {
  const node = new SplitNode('split-1', 'split', {
    batchSize: 1,
  });
  node.logger = createTestLogger();
  
  const items = [1, 2, 3, 4, 5];
  const result = await node.performExecution(items, new MockContext());
  
  if (!Array.isArray(result) || result.length !== 5) {
    throw new Error(`Expected 5 items, got ${result.length}`);
  }
});

asyncTest('SplitNode - Split with batch size', async () => {
  const node = new SplitNode('split-2', 'split', {
    batchSize: 2,
  });
  node.logger = createTestLogger();
  
  const items = [1, 2, 3, 4, 5];
  const result = await node.performExecution(items, new MockContext());
  
  if (result.length !== 3) { // [1,2], [3,4], [5]
    throw new Error(`Expected 3 batches, got ${result.length}`);
  }
});

// AggregateNode Tests
test('AggregateNode - Count items', () => {
  const node = new AggregateNode('agg-1', 'aggregate', {
    aggregateMode: 'count',
  });
  node.logger = createTestLogger();
  
  const items = [1, 2, 3, 4, 5];
  const result = node.countItems(items);
  
  if (result.count !== 5) {
    throw new Error(`Expected count 5, got ${result.count}`);
  }
});

test('AggregateNode - Sum values', () => {
  const node = new AggregateNode('agg-2', 'aggregate', {
    aggregateMode: 'sum',
    field: 'value',
  });
  node.logger = createTestLogger();
  
  const items = [
    { value: 10 },
    { value: 20 },
    { value: 30 },
  ];
  
  const result = node.sumValues(items);
  
  if (result.sum !== 60) {
    throw new Error(`Expected sum 60, got ${result.sum}`);
  }
});

test('AggregateNode - Average values', () => {
  const node = new AggregateNode('agg-3', 'aggregate', {
    aggregateMode: 'average',
    field: 'value',
  });
  node.logger = createTestLogger();
  
  const items = [
    { value: 10 },
    { value: 20 },
    { value: 30 },
  ];
  
  const result = node.averageValues(items);
  
  if (result.average !== 20) {
    throw new Error(`Expected average 20, got ${result.average}`);
  }
});

// JsonTransformNode Tests
asyncTest('JsonTransformNode - JSONata transformation', async () => {
  const node = new JsonTransformNode('json-1', 'json-transform', {
    transformType: 'jsonata',
    expression: '$.name',
  });
  node.logger = createTestLogger();
  
  const input = { name: 'John', age: 30 };
  const result = await node.transformWithJSONata(input);
  
  if (result !== 'John') {
    throw new Error(`Expected 'John', got ${result}`);
  }
});

asyncTest('JsonTransformNode - JMESPath query', async () => {
  const node = new JsonTransformNode('json-2', 'json-transform', {
    transformType: 'jmespath',
    expression: 'user.name',
  });
  node.logger = createTestLogger();
  
  const input = { user: { name: 'Jane', age: 25 } };
  const result = await node.transformWithJMESPath(input);
  
  if (result !== 'Jane') {
    throw new Error(`Expected 'Jane', got ${result}`);
  }
});

// CodeNode Tests
asyncTest('CodeNode - Execute custom code', async () => {
  const node = new CodeNode('code-1', 'code', {
    code: 'return { result: inputs.value * 2 };',
    timeout: 5000,
  });
  node.logger = createTestLogger();
  
  const input = { value: 21 };
  const result = await node.performExecution(input, new MockContext());
  
  if (result.result !== 42) {
    throw new Error(`Expected 42, got ${result.result}`);
  }
});

// ============================================================================
// ACTION NODES TESTS (Mock external APIs)
// ============================================================================

console.log('\n🌐 Testing Action Nodes (with mocks)...\n');

// SlackNode Tests
test('SlackNode - Configuration validation', () => {
  const node = new SlackNode('slack-1', 'slack', {
    webhookUrl: 'https://hooks.slack.com/test',
    message: 'Test message',
  });
  node.logger = createTestLogger();
  
  const metadata = node.getNodeMetadata();
  
  if (metadata.name !== 'Slack' || metadata.category !== 'messaging') {
    throw new Error('Slack node metadata incorrect');
  }
});

test('SlackNode - Template processing', () => {
  const node = new SlackNode('slack-2', 'slack', {
    webhookUrl: 'https://hooks.slack.com/test',
    message: 'Hello {{inputs.name}}',
  });
  node.logger = createTestLogger();
  
  const result = node.processTemplate('Hello {{inputs.name}}', { name: 'World' }, {});
  
  if (result !== 'Hello World') {
    throw new Error(`Expected 'Hello World', got '${result}'`);
  }
});

// DiscordNode Tests
test('DiscordNode - Configuration validation', () => {
  const node = new DiscordNode('discord-1', 'discord', {
    webhookUrl: 'https://discord.com/api/webhooks/test',
    content: 'Test message',
  });
  node.logger = createTestLogger();
  
  const metadata = node.getNodeMetadata();
  
  if (metadata.name !== 'Discord' || metadata.category !== 'messaging') {
    throw new Error('Discord node metadata incorrect');
  }
});

// AirtableNode Tests
test('AirtableNode - Configuration validation', () => {
  const node = new AirtableNode('airtable-1', 'airtable', {
    apiKey: 'test-key',
    baseId: 'appTest123',
    tableName: 'Test Table',
    operation: 'list',
  });
  node.logger = createTestLogger();
  
  const metadata = node.getNodeMetadata();
  
  if (metadata.name !== 'Airtable' || metadata.category !== 'integrations') {
    throw new Error('Airtable node metadata incorrect');
  }
});

// NotionNode Tests
test('NotionNode - Configuration validation', () => {
  const node = new NotionNode('notion-1', 'notion', {
    apiKey: 'test-token',
    operation: 'createPage',
    databaseId: 'test-db-id',
  });
  node.logger = createTestLogger();
  
  const metadata = node.getNodeMetadata();
  
  if (metadata.name !== 'Notion' || metadata.category !== 'integrations') {
    throw new Error('Notion node metadata incorrect');
  }
});

// GitHubNode Tests
test('GitHubNode - Configuration validation', () => {
  const node = new GitHubNode('github-1', 'github', {
    token: 'test-token',
    owner: 'test-owner',
    repo: 'test-repo',
    operation: 'createIssue',
  });
  node.logger = createTestLogger();
  
  const metadata = node.getNodeMetadata();
  
  if (metadata.name !== 'GitHub' || metadata.category !== 'integrations') {
    throw new Error('GitHub node metadata incorrect');
  }
});

// ============================================================================
// VALIDATION TESTS
// ============================================================================

console.log('\n✅ Testing Config Validation...\n');

test('SetNode - Validates required fields', () => {
  const node = new SetNode('set-val', 'set', {
    mode: 'set',
    fields: {},
  });
  
  try {
    node.validateConfig({ mode: 'set', fields: {} });
    throw new Error('Should have thrown validation error');
  } catch (error) {
    if (!error.message.includes('Fields are required')) {
      throw error;
    }
  }
});

test('FilterNode - Validates condition', () => {
  const node = new FilterNode('filter-val', 'filter', {
    filterType: 'condition',
    condition: '',
  });
  
  try {
    node.validateConfig({ filterType: 'condition', condition: '' });
    throw new Error('Should have thrown validation error');
  } catch (error) {
    if (!error.message.includes('Condition is required')) {
      throw error;
    }
  }
});

test('CodeNode - Validates code', () => {
  const node = new CodeNode('code-val', 'code', {
    code: '',
  });
  
  try {
    node.validateConfig({ code: '' });
    throw new Error('Should have thrown validation error');
  } catch (error) {
    if (!error.message.includes('Code is required')) {
      throw error;
    }
  }
});

// ============================================================================
// PRINT RESULTS
// ============================================================================

console.log('\n' + '='.repeat(60));
console.log('TEST RESULTS');
console.log('='.repeat(60));
console.log(`✅ Passed: ${testResults.passed}`);
console.log(`❌ Failed: ${testResults.failed}`);
console.log(`📊 Total: ${testResults.passed + testResults.failed}`);
console.log('='.repeat(60));

if (testResults.failed > 0) {
  console.log('\nFailed Tests:');
  testResults.tests
    .filter(t => t.status === 'FAIL')
    .forEach(t => console.log(`  ❌ ${t.name}: ${t.error}`));
}

console.log('\n✨ Test suite completed!\n');

// Exit with appropriate code
process.exit(testResults.failed > 0 ? 1 : 0);

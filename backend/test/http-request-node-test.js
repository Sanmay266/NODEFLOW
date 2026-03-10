/**
 * HTTP Request Node Tests
 * Tests for production-ready HTTP Request node implementation
 */

const HttpRequestNode = require('../services/nodes/HttpRequestNode');

// Mock context
const mockContext = {
  workflowId: 'test-workflow',
  executionId: 'test-execution',
  userId: 'test-user',
  getNodeCredentials: () => null,
  isCancelled: () => false,
};

async function runTests() {
  console.log('🧪 HTTP Request Node Tests\n');
  console.log('='.repeat(50));
  
  let passed = 0;
  let failed = 0;
  
  // Test 1: Basic instantiation
  try {
    const node = new HttpRequestNode('test-1', 'http-request', {
      url: 'https://httpbin.org/get',
      method: 'GET',
    });
    
    console.log('✅ Test 1: Basic instantiation');
    passed++;
  } catch (error) {
    console.log('❌ Test 1: Basic instantiation -', error.message);
    failed++;
  }
  
  // Test 2: URL with query parameters
  try {
    const node = new HttpRequestNode('test-2', 'http-request', {
      url: 'https://httpbin.org/get',
      method: 'GET',
      queryParameters: { foo: 'bar', baz: '123' },
    });
    
    const config = await node.buildRequestConfig({ json: {} }, mockContext);
    
    if (config.url.includes('foo=bar') && config.url.includes('baz=123')) {
      console.log('✅ Test 2: Query parameters');
      passed++;
    } else {
      throw new Error('Query params not in URL');
    }
  } catch (error) {
    console.log('❌ Test 2: Query parameters -', error.message);
    failed++;
  }
  
  // Test 3: Expression resolution
  try {
    const node = new HttpRequestNode('test-3', 'http-request', {
      url: 'https://api.example.com/users/{{$json.userId}}',
      method: 'GET',
    });
    
    const config = await node.buildRequestConfig({ json: { userId: '12345' } }, mockContext);
    
    if (config.url.includes('12345')) {
      console.log('✅ Test 3: Expression resolution');
      passed++;
    } else {
      throw new Error('Expression not resolved');
    }
  } catch (error) {
    console.log('❌ Test 3: Expression resolution -', error.message);
    failed++;
  }
  
  // Test 4: Dynamic headers
  try {
    const node = new HttpRequestNode('test-4', 'http-request', {
      url: 'https://api.example.com/data',
      method: 'GET',
      headers: {
        'X-Custom-Header': '{{$json.token}}',
        'Accept': 'application/json',
      },
    });
    
    const config = await node.buildRequestConfig({ json: { token: 'abc123' } }, mockContext);
    
    if (config.headers['X-Custom-Header'] === 'abc123' && config.headers['Accept'] === 'application/json') {
      console.log('✅ Test 4: Dynamic headers');
      passed++;
    } else {
      throw new Error('Headers not resolved correctly');
    }
  } catch (error) {
    console.log('❌ Test 4: Dynamic headers -', error.message);
    failed++;
  }
  
  // Test 5: JSON body building
  try {
    const node = new HttpRequestNode('test-5', 'http-request', {
      url: 'https://api.example.com/users',
      method: 'POST',
      bodyType: 'json',
      body: '{"name": "{{$json.name}}", "email": "{{$json.email}}"}',
    });
    
    const config = await node.buildRequestConfig({ 
      json: { name: 'John', email: 'john@example.com' }, 
    }, mockContext);
    
    const body = JSON.parse(config.body);
    if (body.name === 'John' && body.email === 'john@example.com') {
      console.log('✅ Test 5: JSON body with expressions');
      passed++;
    } else {
      throw new Error('Body not built correctly');
    }
  } catch (error) {
    console.log('❌ Test 5: JSON body with expressions -', error.message);
    failed++;
  }
  
  // Test 6: Form-urlencoded body
  try {
    const node = new HttpRequestNode('test-6', 'http-request', {
      url: 'https://api.example.com/login',
      method: 'POST',
      bodyType: 'form-urlencoded',
      body: { username: 'test', password: 'secret' },
    });
    
    const config = await node.buildRequestConfig({ json: {} }, mockContext);
    
    if (config.body.includes('username=test') && 
        config.body.includes('password=secret') &&
        config.headers['Content-Type'] === 'application/x-www-form-urlencoded') {
      console.log('✅ Test 6: Form-urlencoded body');
      passed++;
    } else {
      throw new Error('Form body not built correctly');
    }
  } catch (error) {
    console.log('❌ Test 6: Form-urlencoded body -', error.message);
    failed++;
  }
  
  // Test 7: Basic authentication
  try {
    const node = new HttpRequestNode('test-7', 'http-request', {
      url: 'https://api.example.com/secure',
      method: 'GET',
      authentication: {
        type: 'basic',
        username: 'user',
        password: 'pass',
      },
    });
    
    const config = await node.buildRequestConfig({ json: {} }, mockContext);
    const expectedAuth = 'Basic ' + Buffer.from('user:pass').toString('base64');
    
    if (config.headers['Authorization'] === expectedAuth) {
      console.log('✅ Test 7: Basic authentication');
      passed++;
    } else {
      throw new Error('Auth header not set correctly');
    }
  } catch (error) {
    console.log('❌ Test 7: Basic authentication -', error.message);
    failed++;
  }
  
  // Test 8: Bearer token authentication
  try {
    const node = new HttpRequestNode('test-8', 'http-request', {
      url: 'https://api.example.com/secure',
      method: 'GET',
      authentication: {
        type: 'bearer',
        token: 'my-secret-token',
      },
    });
    
    const config = await node.buildRequestConfig({ json: {} }, mockContext);
    
    if (config.headers['Authorization'] === 'Bearer my-secret-token') {
      console.log('✅ Test 8: Bearer token authentication');
      passed++;
    } else {
      throw new Error('Bearer token not set correctly');
    }
  } catch (error) {
    console.log('❌ Test 8: Bearer token authentication -', error.message);
    failed++;
  }
  
  // Test 9: Input normalization
  try {
    const node = new HttpRequestNode('test-9', 'http-request', {
      url: 'https://api.example.com/data',
      method: 'GET',
    });
    
    // Test array input
    const items1 = node.normalizeInputItems([{ id: 1 }, { id: 2 }]);
    // Test single object
    const items2 = node.normalizeInputItems({ id: 3 });
    // Test items property
    const items3 = node.normalizeInputItems({ items: [{ json: { id: 4 } }] });
    
    if (items1.length === 2 && items2.length === 1 && items3.length === 1) {
      console.log('✅ Test 9: Input normalization');
      passed++;
    } else {
      throw new Error('Input normalization failed');
    }
  } catch (error) {
    console.log('❌ Test 9: Input normalization -', error.message);
    failed++;
  }
  
  // Test 10: Batch chunking
  try {
    const node = new HttpRequestNode('test-10', 'http-request', {
      url: 'https://api.example.com/data',
      method: 'GET',
      batchSize: 3,
    });
    
    const items = [1, 2, 3, 4, 5, 6, 7, 8];
    const batches = node.chunkArray(items, 3);
    
    if (batches.length === 3 && 
        batches[0].length === 3 && 
        batches[1].length === 3 && 
        batches[2].length === 2) {
      console.log('✅ Test 10: Batch chunking');
      passed++;
    } else {
      throw new Error('Chunking failed');
    }
  } catch (error) {
    console.log('❌ Test 10: Batch chunking -', error.message);
    failed++;
  }
  
  // Test 11: Nested value extraction
  try {
    const node = new HttpRequestNode('test-11', 'http-request', {
      url: 'https://api.example.com/data',
      method: 'GET',
    });
    
    const data = {
      response: {
        data: {
          items: [{ id: 1 }, { id: 2 }],
        },
      },
    };
    
    const extracted = node.getNestedValue(data, 'response.data.items');
    
    if (Array.isArray(extracted) && extracted.length === 2) {
      console.log('✅ Test 11: Nested value extraction');
      passed++;
    } else {
      throw new Error('Extraction failed');
    }
  } catch (error) {
    console.log('❌ Test 11: Nested value extraction -', error.message);
    failed++;
  }
  
  // Test 12: Link header parsing
  try {
    const node = new HttpRequestNode('test-12', 'http-request', {
      url: 'https://api.example.com/data',
      method: 'GET',
    });
    
    const linkHeader = '<https://api.example.com/data?page=2>; rel="next", <https://api.example.com/data?page=5>; rel="last"';
    const nextUrl = node.parseLinkHeader(linkHeader, 'next');
    
    if (nextUrl === 'https://api.example.com/data?page=2') {
      console.log('✅ Test 12: Link header parsing');
      passed++;
    } else {
      throw new Error('Link header parsing failed');
    }
  } catch (error) {
    console.log('❌ Test 12: Link header parsing -', error.message);
    failed++;
  }
  
  // Test 13: Sensitive header redaction
  try {
    const node = new HttpRequestNode('test-13', 'http-request', {
      url: 'https://api.example.com/data',
      method: 'GET',
    });
    
    const headers = {
      'Authorization': 'Bearer secret-token',
      'X-API-Key': 'my-api-key',
      'Content-Type': 'application/json',
    };
    
    const redacted = node.redactSensitiveHeaders(headers);
    
    if (redacted['Authorization'] === '[REDACTED]' && 
        redacted['X-API-Key'] === '[REDACTED]' &&
        redacted['Content-Type'] === 'application/json') {
      console.log('✅ Test 13: Sensitive header redaction');
      passed++;
    } else {
      throw new Error('Redaction failed');
    }
  } catch (error) {
    console.log('❌ Test 13: Sensitive header redaction -', error.message);
    failed++;
  }
  
  // Test 14: Config validation
  try {
    const node = new HttpRequestNode('test-14', 'http-request', {
      url: 'https://api.example.com/data',
      method: 'GET',
    });
    
    // Should pass
    node.validateConfig({ url: 'https://api.example.com', timeout: 5000 });
    
    // Should fail
    let failed14 = false;
    try {
      node.validateConfig({ url: '', timeout: 5000 });
    } catch (e) {
      failed14 = true;
    }
    
    if (failed14) {
      console.log('✅ Test 14: Config validation');
      passed++;
    } else {
      throw new Error('Validation should have failed');
    }
  } catch (error) {
    console.log('❌ Test 14: Config validation -', error.message);
    failed++;
  }
  
  // Test 15: Metadata generation
  try {
    const node = new HttpRequestNode('test-15', 'http-request', {
      url: 'https://api.example.com/data',
      method: 'GET',
    });
    
    const metadata = node.getNodeMetadata();
    
    if (metadata.name === 'HTTP Request' &&
        metadata.outputs.length === 2 &&
        metadata.outputs.find(o => o.id === 'error') &&
        metadata.configSchema.url &&
        metadata.configSchema.pagination) {
      console.log('✅ Test 15: Metadata generation');
      passed++;
    } else {
      throw new Error('Metadata incomplete');
    }
  } catch (error) {
    console.log('❌ Test 15: Metadata generation -', error.message);
    failed++;
  }
  
  // Summary
  console.log('\n' + '='.repeat(50));
  console.log(`\n📊 Results: ${passed} passed, ${failed} failed`);
  console.log(`   Success rate: ${((passed / (passed + failed)) * 100).toFixed(1)}%\n`);
  
  if (failed === 0) {
    console.log('🎉 All tests passed! HTTP Request node is production ready.\n');
  } else {
    console.log('⚠️  Some tests failed. Please review the implementation.\n');
    process.exit(1);
  }
}

// Run tests
runTests().catch(console.error);

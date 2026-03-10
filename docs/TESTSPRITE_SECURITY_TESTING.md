# TestSprite Security Testing Guide

## Using TestSprite to Validate Security Improvements

TestSprite can help validate that the security changes work correctly without breaking functionality.

---

## Setup TestSprite

### 1. Get API Key
Visit [TestSprite](https://testsprite.com) to get your API key.

### 2. Update Configuration
Edit `.kiro/settings/mcp.json`:
```json
{
  "mcpServers": {
    "TestSprite": {
      "command": "npx",
      "args": ["@testsprite/testsprite-mcp@latest"],
      "env": {
        "API_KEY": "your-actual-api-key-here"
      },
      "disabled": false,
      "autoApprove": []
    }
  }
}
```

---

## Security Test Scenarios

### Test 1: Credential Encryption
**Goal**: Verify AES-256-GCM encryption works correctly

**Test Steps**:
1. Create a new credential via API
2. Verify credential is stored encrypted
3. Retrieve credential and verify decryption works
4. Verify tampered credentials are rejected

**Expected Results**:
- ✅ Credentials encrypt/decrypt successfully
- ✅ Tampered data throws authentication error
- ✅ Invalid format is rejected

### Test 2: Code Execution Sandbox
**Goal**: Verify isolated-vm prevents malicious code

**Test Steps**:
1. Create workflow with CodeNode
2. Try to execute safe code (should work)
3. Try to execute dangerous code (should be blocked)
4. Verify memory limits work
5. Verify timeout protection works

**Dangerous Code Examples to Test**:
```javascript
// Should be blocked
require('fs').readFileSync('/etc/passwd')
process.exit(1)
eval('malicious code')
global.process
```

**Expected Results**:
- ✅ Safe code executes successfully
- ✅ Dangerous patterns are blocked
- ✅ Memory limits prevent exhaustion
- ✅ Timeouts prevent infinite loops

### Test 3: HTTPS Enforcement
**Goal**: Verify HTTPS redirect works in production

**Test Steps**:
1. Set NODE_ENV=production
2. Make HTTP request to server
3. Verify 301 redirect to HTTPS
4. Verify security headers present

**Expected Results**:
- ✅ HTTP redirects to HTTPS (301)
- ✅ HSTS header present
- ✅ CSP header present
- ✅ Other security headers present

### Test 4: Rate Limiting
**Goal**: Verify rate limiting still works

**Test Steps**:
1. Make multiple rapid requests to auth endpoint
2. Verify rate limit kicks in
3. Wait for window to reset
4. Verify requests work again

**Expected Results**:
- ✅ Rate limit enforced (429 status)
- ✅ Retry-After header present
- ✅ Limit resets after window

### Test 5: Workflow Execution
**Goal**: Verify workflows still execute correctly

**Test Steps**:
1. Create workflow with various node types
2. Execute workflow
3. Verify all nodes execute successfully
4. Verify data flows correctly

**Node Types to Test**:
- CodeNode (custom JavaScript)
- IfElseNode (conditions)
- SwitchNode (branching)
- HttpRequestNode (API calls)
- FilterNode (data filtering)

**Expected Results**:
- ✅ All nodes execute without errors
- ✅ Data flows correctly between nodes
- ✅ Execution completes successfully

---

## Running Tests with TestSprite

### Option 1: Via Kiro IDE
1. Open Kiro command palette
2. Type "TestSprite"
3. Select "Bootstrap Tests"
4. Choose test scope (codebase or diff)
5. Let TestSprite generate and run tests

### Option 2: Via MCP Tools
Use the TestSprite MCP tools directly:

```javascript
// 1. Bootstrap tests
mcp_TestSprite_testsprite_bootstrap_tests({
  localPort: 4000,
  type: "backend",
  projectPath: "/absolute/path/to/nodeflow",
  testScope: "codebase",
  pathname: "/api/health"
})

// 2. Generate test plan
mcp_TestSprite_testsprite_generate_backend_test_plan({
  projectPath: "/absolute/path/to/nodeflow"
})

// 3. Execute tests
mcp_TestSprite_testsprite_generate_code_and_execute({
  projectName: "nodeflow",
  projectPath: "/absolute/path/to/nodeflow",
  testIds: [], // empty = all tests
  additionalInstruction: "Focus on security-related functionality"
})
```

---

## Manual Security Testing Checklist

If you prefer manual testing over TestSprite:

### Credential Encryption
```bash
# Test encryption
node -e "
const CredentialService = require('./backend/services/CredentialService');
const test = { apiKey: 'test123', secret: 'secret456' };
const encrypted = CredentialService.encrypt(test);
console.log('Encrypted format:', encrypted.split(':').length === 3 ? 'GCM ✅' : 'CBC ❌');
const decrypted = CredentialService.decrypt(encrypted);
console.log('Decryption works:', JSON.stringify(test) === JSON.stringify(decrypted) ? '✅' : '❌');
"
```

### Code Sandbox
```bash
# Test safe code
node -e "
const { executeInSandbox } = require('./backend/utils/sandboxExecutor');
executeInSandbox('return 42', {}, { timeout: 1000 })
  .then(r => console.log('Safe code:', r === 42 ? '✅' : '❌'))
  .catch(e => console.log('Safe code failed ❌:', e.message));
"

# Test dangerous code (should fail)
node -e "
const { executeInSandbox } = require('./backend/utils/sandboxExecutor');
executeInSandbox('require(\"fs\")', {}, { timeout: 1000 })
  .then(r => console.log('Dangerous code blocked ❌'))
  .catch(e => console.log('Dangerous code blocked ✅'));
"
```

### HTTPS Redirect
```bash
# Test redirect (requires server running in production mode)
NODE_ENV=production npm start &
sleep 5
curl -I http://localhost:4000/api/health
# Should see: HTTP/1.1 301 Moved Permanently
# Location: https://localhost:4000/api/health
```

### Security Headers
```bash
# Check security headers
curl -I https://your-domain.com/api/health | grep -i "strict-transport-security\|content-security-policy\|x-frame-options"
```

---

## Test Results Documentation

After running tests, document results:

### Template
```markdown
# Security Test Results

**Date**: [Date]
**Tester**: [Name]
**Environment**: [Development/Production]

## Test Results

### Credential Encryption
- [ ] Encryption works: ✅/❌
- [ ] Decryption works: ✅/❌
- [ ] Tamper detection: ✅/❌
- [ ] Format validation: ✅/❌

### Code Sandbox
- [ ] Safe code executes: ✅/❌
- [ ] Dangerous code blocked: ✅/❌
- [ ] Memory limits work: ✅/❌
- [ ] Timeout protection: ✅/❌

### HTTPS Enforcement
- [ ] HTTP redirects: ✅/❌
- [ ] HSTS header: ✅/❌
- [ ] CSP header: ✅/❌
- [ ] Other headers: ✅/❌

### Workflow Execution
- [ ] CodeNode works: ✅/❌
- [ ] IfElseNode works: ✅/❌
- [ ] SwitchNode works: ✅/❌
- [ ] HttpRequestNode works: ✅/❌

## Issues Found
[List any issues discovered]

## Recommendations
[List any recommendations]
```

---

## Continuous Testing

### Add to CI/CD Pipeline
```yaml
# .github/workflows/security-tests.yml
name: Security Tests

on: [push, pull_request]

jobs:
  security-tests:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v2
      - uses: actions/setup-node@v2
      - run: npm install
      - run: npm run test:security
      
      # Add TestSprite tests
      - name: Run TestSprite Security Tests
        env:
          TESTSPRITE_API_KEY: ${{ secrets.TESTSPRITE_API_KEY }}
        run: |
          npx @testsprite/testsprite-mcp test \
            --focus security \
            --project nodeflow
```

### Add npm Script
```json
{
  "scripts": {
    "test:security": "node scripts/test-security.js"
  }
}
```

---

## Summary

TestSprite is **configured but not actively used** in your codebase. The security changes we made don't affect TestSprite, but you can use TestSprite to validate that the security improvements work correctly.

**Next Steps**:
1. Get TestSprite API key
2. Update `.kiro/settings/mcp.json`
3. Run TestSprite to generate security tests
4. Execute tests and verify results
5. Document findings

**Alternative**: Use the manual testing checklist above if you prefer not to use TestSprite.

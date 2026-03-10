# NodeFlow Security Documentation

## Security Fixes Applied

This document outlines the security vulnerabilities that were identified and fixed in NodeFlow.

---

## 🔒 Critical Vulnerabilities Fixed

### 1. **Code Injection Vulnerability (CRITICAL)** ✅ FIXED - UPGRADED

**Previous Issue:**
- Used deprecated vm2 library with known CVEs
- Multiple security vulnerabilities (CVE-2023-32313, CVE-2023-37466)
- Library no longer maintained

**Fix Applied:**
- **Replaced vm2 with isolated-vm** (modern, actively maintained)
- True V8 isolate with complete memory isolation
- Memory limits (128MB default) to prevent exhaustion
- Timeout protection (configurable per node type)
- No access to Node.js internals
- Active security updates and maintenance

**New Implementation:**
```javascript
// New sandbox executor using isolated-vm
const { executeInSandbox } = require('../utils/sandboxExecutor');

const result = await executeInSandbox(code, context, {
  timeout: 5000,
  memoryLimit: 128 // MB
});
```

**Files Modified:**
- `backend/utils/sandboxExecutor.js` (NEW)
- `backend/services/nodes/CodeNode.js`
- `backend/services/nodes/IfElseNode.js`
- `backend/services/nodes/SwitchNode.js`
- `backend/services/nodes/WaitNode.js`
- `backend/services/nodes/HttpRequestNode.js`
- `backend/services/BaseNode.js`

**Security Features:**
- True isolation (separate V8 context)
- Memory limits prevent DoS attacks
- Timeout protection prevents infinite loops
- No escape possible from sandbox
- Regular security updates

---

### 2. **Weak Credential Encryption (HIGH)** ✅ FIXED - UPGRADED

**Previous Issue:**
- Used AES-256-CBC (no authentication)
- Vulnerable to padding oracle attacks
- No integrity checking
- Simple key derivation (padding/truncation)

**Fix Applied:**
- **Upgraded to AES-256-GCM** (authenticated encryption)
- 12-byte IV (optimal for GCM mode)
- 16-byte authentication tag for integrity
- Proper key derivation using scrypt
- Format: `IV:AuthTag:EncryptedData`

**New Implementation:**
```javascript
// AES-256-GCM with authentication
encrypt(data) {
  const iv = crypto.randomBytes(12); // GCM optimal IV size
  const cipher = crypto.createCipheriv('aes-256-gcm', this.secretKey, iv);
  let encrypted = cipher.update(text, 'utf8');
  encrypted = Buffer.concat([encrypted, cipher.final()]);
  const authTag = cipher.getAuthTag(); // Authentication tag
  return iv.toString('hex') + ':' + authTag.toString('hex') + ':' + encrypted.toString('hex');
}
```

**Security Features:**
- Authenticated encryption (AEAD)
- Tamper detection via auth tag
- Proper key derivation with scrypt
- NIST recommended algorithm
- Production-ready encryption

**Configuration Required:**
```bash
CREDENTIAL_SECRET_KEY=your-strong-secret-key-here
```

---

### 3. **No HTTPS Enforcement (MEDIUM)** ✅ FIXED

**Previous Issue:**
- HTTP requests accepted in production
- No automatic HTTPS redirect
- Minimal security headers
- No HSTS (HTTP Strict Transport Security)

**Fix Applied:**
- **Automatic HTTPS redirect** in production
- Comprehensive security headers via Helmet.js
- HSTS with 1-year max-age
- Content Security Policy (CSP)
- Protection against common attacks

**New Implementation:**
```javascript
// HTTPS enforcement middleware (production only)
if (process.env.NODE_ENV === 'production') {
  app.use((req, res, next) => {
    if (req.secure || req.headers['x-forwarded-proto'] === 'https') {
      return next();
    }
    return res.redirect(301, `https://${req.hostname}${req.url}`);
  });
}

// Enhanced security headers
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'"],
      // ... comprehensive CSP
    }
  },
  hsts: {
    maxAge: 31536000, // 1 year
    includeSubDomains: true,
    preload: true
  }
}));
```

**Security Headers Added:**
- HSTS (HTTP Strict Transport Security)
- CSP (Content Security Policy)
- X-Frame-Options (clickjacking protection)
- X-Content-Type-Options (MIME sniffing protection)
- X-XSS-Protection (browser XSS protection)

---

### 2. **Information Disclosure (HIGH)** ✅ FIXED

**Previous Issue:**
- Stack traces exposed in production
- Error messages leaked internal paths and code structure
- Unsafe default behavior when NODE_ENV not set

**Fix Applied:**
- Removed all stack trace exposure
- Implemented sanitized error responses
- Strict NODE_ENV checking (must be 'development' to show details)
- Never expose stack traces even in development

**Files Modified:**
- `backend/server.js`
- `backend/routes/auth.js`
- `backend/utils/securityUtils.js`

**Before:**
```javascript
// UNSAFE
res.json({
  error: err.message,
  stack: err.stack // Exposed internal paths!
});
```

**After:**
```javascript
// SAFE
const sanitized = sanitizeError(err, isDevelopment);
res.json(sanitized); // Only safe error code and message
```

---

### 3. **Insecure Logging (MEDIUM)** ✅ FIXED

**Previous Issue:**
- Sensitive data logged to console (passwords, tokens, API keys)
- No sanitization before logging
- Error objects logged with full details

**Fix Applied:**
- Created `SecureLogger` class with automatic sanitization
- Redacts sensitive fields (password, token, secret, apiKey, etc.)
- Never logs stack traces
- Pattern-based detection of sensitive data

**Files Modified:**
- `backend/services/ErrorHandlingService.js`
- `backend/services/TransformNode.js`
- `backend/services/ConditionNode.js`
- `backend/utils/securityUtils.js`

**Usage:**
```javascript
const logger = new SecureLogger('ServiceName');
logger.log('User action', { userId, data }); // Automatically sanitized
logger.error('Error occurred', error); // No stack trace
```

---

## 🛡️ Security Features Implemented

### Input Validation
- **validateUserCode()**: Blocks dangerous patterns in user-provided code
- Prevents: `require()`, `import`, `eval()`, `process`, `fs`, `child_process`, etc.
- Maximum code length: 10,000 characters

### Sandboxed Execution
- **vm2** library for secure code execution
- Limited sandbox with only safe built-ins
- Timeout protection (prevents infinite loops)
- No access to Node.js internals

### Secure Logging
- **SecureLogger**: Automatic data sanitization
- Redacts sensitive field patterns
- No stack trace logging
- Structured logging format

### Error Sanitization
- **sanitizeError()**: Clean error responses for clients
- Only exposes error code and generic message
- No internal details in production
- Request ID for support tracking

### Safe Context Creation
- **createSafeContext()**: Limited execution environment
- Deep clones input data (prevents mutation)
- Only exposes safe built-in objects
- Sandboxed console for debugging

---

## 🔐 Security Best Practices

### For Developers

1. **Never use `eval()` or `Function()` constructor**
   - Always use vm2 for user code execution
   - Validate all user input before execution

2. **Always sanitize logs**
   - Use `SecureLogger` instead of `console.log`
   - Never log sensitive data (passwords, tokens, keys)

3. **Sanitize error responses**
   - Use `sanitizeError()` before sending to client
   - Never expose stack traces in production

4. **Validate user input**
   - Use `validateUserCode()` for code inputs
   - Implement input validation for all user data

5. **Set NODE_ENV properly**
   - Production: `NODE_ENV=production`
   - Development: `NODE_ENV=development`
   - Never leave undefined

### For Deployment

1. **Environment Variables**
   ```bash
   NODE_ENV=production
   JWT_SECRET=<strong-random-secret>
   ```

2. **Dependencies**
   - Keep vm2 updated: `npm update vm2`
   - Run security audits: `npm audit`
   - Fix vulnerabilities: `npm audit fix`

3. **Monitoring**
   - Monitor error logs for attack patterns
   - Set up alerts for repeated failures
   - Track circuit breaker states

---

## 📋 Security Checklist

- [x] Code injection vulnerability fixed (vm2 sandboxing)
- [x] Information disclosure fixed (no stack traces)
- [x] Secure logging implemented (data sanitization)
- [x] Input validation added (dangerous pattern detection)
- [x] Error sanitization implemented
- [x] Safe execution context created
- [x] SQL injection protected (parameterized queries)
- [x] Password hashing (bcrypt with 12 rounds)
- [x] JWT authentication
- [x] Circuit breakers for resilience

---

## 🚨 Remaining Security Considerations

### To Implement (Future)

1. **Rate Limiting**
   - Add rate limiting middleware for API endpoints
   - Prevent brute force attacks on auth endpoints
   - Limit workflow execution frequency per user

2. **Credential Management**
   - Implement secure credential storage
   - Encrypt sensitive configuration data
   - Use environment variables for secrets

3. **HTTPS/TLS**
   - Enforce HTTPS in production
   - Use secure cookies for sessions
   - Implement HSTS headers

4. **Input Sanitization**
   - Add XSS protection for user inputs
   - Sanitize workflow names and descriptions
   - Validate all API inputs

5. **Audit Logging**
   - Log all security-relevant events
   - Track authentication attempts
   - Monitor workflow execution patterns

6. **Security Headers**
   - Add helmet.js for security headers
   - Implement CSP (Content Security Policy)
   - Enable CORS properly

---

## 📚 Security Resources

### Dependencies
- **vm2**: Sandboxed JavaScript execution
  - Docs: https://github.com/patriksimek/vm2
  - Version: Latest stable

### References
- OWASP Top 10: https://owasp.org/www-project-top-ten/
- Node.js Security Best Practices: https://nodejs.org/en/docs/guides/security/
- Express Security: https://expressjs.com/en/advanced/best-practice-security.html

---

## 🔍 Security Testing

### Manual Testing

1. **Test Code Injection Protection**
   ```javascript
   // Try to inject dangerous code
   const maliciousCode = "require('fs').readFileSync('/etc/passwd')";
   // Should be blocked by validateUserCode()
   ```

2. **Test Error Handling**
   ```bash
   # Trigger an error and verify no stack trace
   curl -X POST http://localhost:4000/api/workflows/invalid
   # Should return sanitized error only
   ```

3. **Test Logging Sanitization**
   ```javascript
   // Log sensitive data
   logger.log('User data', { password: 'secret123', apiKey: 'key123' });
   // Should see [REDACTED] in logs
   ```

### Automated Testing

```bash
# Run security audit
npm audit

# Check for vulnerabilities
npm audit fix

# Update dependencies
npm update
```

---

## 📞 Security Contact

For security issues or vulnerabilities:
- **DO NOT** create public GitHub issues
- Email: security@nodeflow.example.com (if available)
- Report privately through GitHub Security Advisories

---

## 📝 Changelog

### 2025-10-31 - Security Hardening Release

**Critical Fixes:**
- Fixed code injection in TransformNode and ConditionNode
- Removed stack trace exposure in error responses
- Implemented secure logging with data sanitization
- Added input validation for user code

**Security Enhancements:**
- Added vm2 sandboxing for code execution
- Created SecureLogger utility
- Implemented error sanitization
- Added safe execution context

**Files Added:**
- `backend/utils/securityUtils.js`
- `SECURITY.md`

**Files Modified:**
- `backend/services/TransformNode.js`
- `backend/services/ConditionNode.js`
- `backend/services/ErrorHandlingService.js`
- `backend/server.js`
- `backend/routes/auth.js`
- `package.json` (added vm2 dependency)

---

## ✅ Verification

To verify security fixes are working:

1. **Start the server**
   ```bash
   npm start
   ```

2. **Check logs for sanitization**
   - Logs should not contain passwords, tokens, or stack traces
   - Should see `[REDACTED]` for sensitive fields

3. **Test code execution**
   - Create a workflow with TransformNode
   - Try to use `require()` - should be blocked
   - Verify timeout protection works

4. **Test error responses**
   - Trigger errors via API
   - Verify no stack traces in responses
   - Check only sanitized errors returned

---

**Last Updated:** October 31, 2025  
**Security Level:** ✅ Production Ready (with recommendations)

# Dev Mode Removal & Supabase Integration Guide

This document tracks all files containing dev mode code and provides step-by-step instructions to:
1. Disable dev mode
2. Remove dev mode code
3. Integrate fully with Supabase

---

## Quick Disable (Without Code Removal)

To disable dev mode without removing code, set in your `.env`:

```env
NODE_ENV=production
DEV_MODE=false
```

This will make all `DEV_MODE` checks return `false` and use Supabase instead.

---

## Files With Dev Mode Code

### 1. Core Configuration

| File | Purpose | Lines to Modify |
|------|---------|-----------------|
| `backend/config/devMode.js` | Central dev mode config | DELETE entire file after migration |

### 2. Models (In-Memory Storage)

| File | Dev Mode Feature | Action Required |
|------|------------------|-----------------|
| `backend/models/Workflow.js` | In-memory workflow storage | Remove `if (DEV_MODE)` blocks |
| `backend/models/Execution.js` | In-memory execution storage | Remove `if (DEV_MODE)` blocks |
| `backend/models/Credential.js` | In-memory credential storage | Remove `if (DEV_MODE)` blocks |
| `backend/models/User.js` | In-memory user storage | Remove `if (DEV_MODE)` blocks |
| `backend/models/WorkflowVersion.js` | In-memory version storage | Remove `if (DEV_MODE)` blocks |

### 3. Routes

| File | Dev Mode Feature | Action Required |
|------|------------------|-----------------|
| `backend/routes/executions.js` | Bypasses Supabase queries | Remove `if (DEV_MODE)` blocks |
| `backend/routes/monitoring.js` | Uses in-memory data | Remove `if (DEV_MODE)` blocks |
| `backend/routes/templates.js` | Uses in-memory templates | Remove `if (DEV_MODE)` blocks |
| `backend/routes/webhooks.js` | Uses in-memory workflows | Remove `if (DEV_MODE)` blocks |
| `backend/routes/health.js` | Shows dev mode status | Remove dev mode indicator |
| `backend/routes/oauth.js` | Fallback user ID | Remove dev user fallback |

### 4. Middleware

| File | Dev Mode Feature | Action Required |
|------|------------------|-----------------|
| `backend/middleware/index.js` | Auth bypass | Remove auth bypass code |

### 5. Services

| File | Dev Mode Feature | Action Required |
|------|------------------|-----------------|
| `backend/services/AuditService.js` | Skips DB persistence | Remove `if (DEV_MODE)` block |

---

## Step-by-Step Removal Process

### Phase 1: Prepare Supabase

1. **Ensure Supabase is configured:**
   ```env
   SUPABASE_URL=your-project-url
   SUPABASE_ANON_KEY=your-anon-key
   SUPABASE_SERVICE_KEY=your-service-key
   ```

2. **Run database migrations:**
   ```bash
   # Apply the schema
   psql $DATABASE_URL < backend/config/supabase_schema.sql
   psql $DATABASE_URL < backend/config/migrations/001_workflow_versions.sql
   ```

3. **Verify connection:**
   ```bash
   node backend/test-supabase-api.js
   ```

### Phase 2: Remove Dev Mode from Models

#### `backend/models/Workflow.js`

**REMOVE these sections:**
```javascript
// Line 4-6: Remove DEV_MODE constant and inMemoryWorkflows
const DEV_MODE = process.env.NODE_ENV === 'development';
const inMemoryWorkflows = new Map();

// Line 8-42: Remove sample workflow initialization
if (DEV_MODE) { ... }

// In each method, remove the if (DEV_MODE) blocks and keep only the Supabase code
```

**KEEP only the Supabase implementation in each method.**

#### `backend/models/Execution.js`

**REMOVE:**
- Lines 4-6: `DEV_MODE` constant and `inMemoryExecutions`
- All `if (DEV_MODE) { ... }` blocks in methods

#### `backend/models/Credential.js`

**REMOVE:**
- Lines 5-7: `DEV_MODE` constant and `inMemoryCredentials`
- Lines 9-38: Sample credential initialization
- All `if (DEV_MODE) { ... }` blocks

#### `backend/models/User.js`

**REMOVE:**
- Lines 4-6: `DEV_MODE` constant and `inMemoryUsers`
- Lines 8-34: Dev user initialization
- All `if (DEV_MODE) { ... }` blocks

#### `backend/models/WorkflowVersion.js`

**REMOVE:**
- Lines 5-7: `DEV_MODE` constant and `inMemoryVersions`
- All `if (DEV_MODE) { ... }` blocks

### Phase 3: Remove Dev Mode from Routes

#### `backend/routes/executions.js`

**REMOVE:**
- Line 7: `const { DEV_MODE, logDevOp } = require('../config/devMode');`
- All `if (DEV_MODE) { ... }` blocks (lines 27-130, 136-193, 198-300, 304-440, 443-480)

#### `backend/routes/monitoring.js`

**REMOVE:**
- Line 4: `const { DEV_MODE, logDevOp } = require('../config/devMode');`
- All `if (DEV_MODE) { ... }` blocks

#### `backend/routes/templates.js`

**REMOVE:**
- Line 5: `const { DEV_MODE, stores, logDevOp } = require('../config/devMode');`
- All `if (DEV_MODE) { ... }` blocks

#### `backend/routes/webhooks.js`

**REMOVE:**
- Line 6: `const { DEV_MODE, logDevOp } = require('../config/devMode');`
- All `if (DEV_MODE) { ... }` blocks

#### `backend/routes/health.js`

**REMOVE:**
- Line 7: `const { DEV_MODE } = require('../config/devMode');`
- Line 98: `devMode: DEV_MODE,`
- Lines 122-147: Dev mode database status block

#### `backend/routes/oauth.js`

**REMOVE:**
- Line 14: `const DEV_MODE = process.env.NODE_ENV !== 'production';`
- Lines 18-21: Dev user fallback

### Phase 4: Remove Dev Mode from Middleware

#### `backend/middleware/index.js`

**REMOVE:**
- Lines 4-5: `DEV_MODE` constant
- Lines 7-11: Mock user object
- Lines 13-30: Dev mode auth bypass block

**KEEP only the real JWT authentication logic.**

### Phase 5: Remove Dev Mode from Services

#### `backend/services/AuditService.js`

**REMOVE:**
- Lines 180-184: Dev mode database skip

### Phase 6: Delete Dev Mode Config

```bash
rm backend/config/devMode.js
```

### Phase 7: Update Environment

```env
# .env for production
NODE_ENV=production

# Supabase
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_ANON_KEY=your-anon-key
SUPABASE_SERVICE_KEY=your-service-key

# JWT (required for real auth)
JWT_SECRET=your-secure-secret-key
JWT_EXPIRES_IN=7d
```

---

## Supabase Schema Reference

Ensure these tables exist in Supabase:

```sql
-- Users (handled by Supabase Auth)

-- Workflows
CREATE TABLE workflows (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES auth.users(id),
  name VARCHAR(255) NOT NULL,
  description TEXT,
  nodes JSONB DEFAULT '[]',
  connections JSONB DEFAULT '[]',
  config JSONB DEFAULT '{}',
  is_active BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Executions
CREATE TABLE executions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  workflow_id UUID REFERENCES workflows(id) ON DELETE CASCADE,
  status VARCHAR(50) DEFAULT 'pending',
  started_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  error TEXT,
  node_outputs JSONB DEFAULT '{}',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Credentials
CREATE TABLE credentials (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES auth.users(id),
  name VARCHAR(255) NOT NULL,
  type VARCHAR(100) NOT NULL,
  data_encrypted TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Workflow Versions
CREATE TABLE workflow_versions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  workflow_id UUID REFERENCES workflows(id) ON DELETE CASCADE,
  version_number INTEGER NOT NULL,
  nodes JSONB NOT NULL,
  connections JSONB NOT NULL,
  config JSONB DEFAULT '{}',
  change_summary TEXT,
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Templates
CREATE TABLE templates (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name VARCHAR(255) NOT NULL,
  description TEXT,
  category VARCHAR(100),
  nodes JSONB NOT NULL,
  connections JSONB NOT NULL,
  config JSONB DEFAULT '{}',
  is_public BOOLEAN DEFAULT false,
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ DEFAULT NOW()
);
```

---

## Verification Checklist

After removal, verify:

- [ ] `grep -r "DEV_MODE" backend/` returns no results
- [ ] `grep -r "devMode" backend/` returns no results (except comments)
- [ ] `grep -r "inMemory" backend/` returns no results
- [ ] Server starts without errors: `npm start`
- [ ] Auth works: Login/register creates real users
- [ ] Workflows save to Supabase
- [ ] Executions are recorded
- [ ] Credentials are encrypted and stored
- [ ] Health check shows database connected

---

## Rollback Plan

If issues occur, you can temporarily re-enable dev mode:

```env
NODE_ENV=development
```

This will use in-memory storage while you debug Supabase issues.

---

## Files to Delete After Migration

Once fully migrated and tested:

```bash
# Delete dev mode config
rm backend/config/devMode.js

# Delete this guide (optional)
rm DEV_MODE_REMOVAL_GUIDE.md
```

---

## Summary

| Category | Files | Status |
|----------|-------|--------|
| Config | 1 file | `backend/config/devMode.js` |
| Models | 5 files | Workflow, Execution, Credential, User, WorkflowVersion |
| Routes | 6 files | executions, monitoring, templates, webhooks, health, oauth |
| Middleware | 1 file | `backend/middleware/index.js` |
| Services | 1 file | `backend/services/AuditService.js` |
| **Total** | **14 files** | Need modification |

**Estimated time to remove:** 2-3 hours
**Risk level:** Medium (test thoroughly before production)

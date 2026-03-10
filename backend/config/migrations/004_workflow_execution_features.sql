-- Migration: Workflow Execution Advanced Features
-- Adds support for:
-- 1. Workflow variables/environment
-- 2. Execution quotas/limits per user
-- 3. Execution scheduling with complex rules
-- 4. Execution priority queues
-- 5. Execution cancellation/pause
-- 6. Execution timeout configuration
-- 7. Workflow execution dependencies

-- ============================================
-- 1. Workflow Variables/Environment
-- ============================================

DROP TABLE IF EXISTS workflow_variables CASCADE;

CREATE TABLE workflow_variables (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    workflow_id UUID NOT NULL REFERENCES workflows(id) ON DELETE CASCADE,
    key VARCHAR(255) NOT NULL,
    value TEXT,
    type VARCHAR(50) DEFAULT 'string', -- string, number, boolean, json, secret
    is_secret BOOLEAN DEFAULT false,
    description TEXT,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW(),
    UNIQUE(workflow_id, key)
);

CREATE INDEX idx_workflow_variables_workflow ON workflow_variables(workflow_id);

-- ============================================
-- 2. User Execution Quotas/Limits
-- ============================================

DROP TABLE IF EXISTS user_quotas CASCADE;

CREATE TABLE user_quotas (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    quota_type VARCHAR(50) NOT NULL, -- daily_executions, monthly_executions, concurrent_executions, workflow_count
    limit_value INTEGER NOT NULL,
    current_usage INTEGER DEFAULT 0,
    reset_at TIMESTAMP,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW(),
    UNIQUE(user_id, quota_type)
);

CREATE INDEX idx_user_quotas_user ON user_quotas(user_id);

-- ============================================
-- 3. Execution Scheduling (Complex Rules)
-- ============================================
-- 3. Execution Scheduling (Complex Rules)
-- ============================================

-- Drop existing table if it exists (to ensure clean state)
DROP TABLE IF EXISTS workflow_schedules CASCADE;

CREATE TABLE workflow_schedules (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    workflow_id UUID NOT NULL REFERENCES workflows(id) ON DELETE CASCADE,
    name VARCHAR(255),
    cron_expression VARCHAR(255),
    timezone VARCHAR(100) DEFAULT 'UTC',
    enabled BOOLEAN DEFAULT true,
    start_date TIMESTAMP,
    end_date TIMESTAMP,
    max_runs INTEGER, -- null = unlimited
    run_count INTEGER DEFAULT 0,
    last_run_at TIMESTAMP,
    next_run_at TIMESTAMP,
    conditions JSONB, -- complex scheduling conditions
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX idx_workflow_schedules_workflow ON workflow_schedules(workflow_id);
CREATE INDEX idx_workflow_schedules_next_run ON workflow_schedules(next_run_at) WHERE enabled = true;

-- ============================================
-- 4. Execution Priority & Queue Management
-- ============================================

ALTER TABLE executions ADD COLUMN IF NOT EXISTS priority INTEGER DEFAULT 5; -- 1-10, higher = more priority
ALTER TABLE executions ADD COLUMN IF NOT EXISTS queue_name VARCHAR(100) DEFAULT 'default';
ALTER TABLE executions ADD COLUMN IF NOT EXISTS queued_at TIMESTAMP;
ALTER TABLE executions ADD COLUMN IF NOT EXISTS started_at TIMESTAMP;

CREATE INDEX IF NOT EXISTS idx_executions_priority ON executions(priority DESC, queued_at ASC) WHERE status = 'queued';
CREATE INDEX IF NOT EXISTS idx_executions_queue ON executions(queue_name, status);

-- ============================================
-- 5. Execution Cancellation/Pause
-- ============================================

ALTER TABLE executions ADD COLUMN IF NOT EXISTS can_cancel BOOLEAN DEFAULT true;
ALTER TABLE executions ADD COLUMN IF NOT EXISTS can_pause BOOLEAN DEFAULT true;
ALTER TABLE executions ADD COLUMN IF NOT EXISTS paused_at TIMESTAMP;
ALTER TABLE executions ADD COLUMN IF NOT EXISTS resumed_at TIMESTAMP;
ALTER TABLE executions ADD COLUMN IF NOT EXISTS cancelled_at TIMESTAMP;
ALTER TABLE executions ADD COLUMN IF NOT EXISTS cancelled_by UUID REFERENCES users(id);
ALTER TABLE executions ADD COLUMN IF NOT EXISTS cancellation_reason TEXT;

-- ============================================
-- 6. Execution Timeout Configuration
-- ============================================

ALTER TABLE workflows ADD COLUMN IF NOT EXISTS execution_timeout INTEGER DEFAULT 300; -- seconds, default 5 minutes
ALTER TABLE workflows ADD COLUMN IF NOT EXISTS node_timeout INTEGER DEFAULT 60; -- seconds per node
ALTER TABLE executions ADD COLUMN IF NOT EXISTS timeout_at TIMESTAMP;
ALTER TABLE executions ADD COLUMN IF NOT EXISTS timed_out BOOLEAN DEFAULT false;

-- ============================================
-- 7. Workflow Execution Dependencies
-- ============================================

DROP TABLE IF EXISTS execution_dependencies CASCADE;
DROP TABLE IF EXISTS workflow_dependencies CASCADE;

CREATE TABLE workflow_dependencies (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    workflow_id UUID NOT NULL REFERENCES workflows(id) ON DELETE CASCADE,
    depends_on_workflow_id UUID NOT NULL REFERENCES workflows(id) ON DELETE CASCADE,
    dependency_type VARCHAR(50) DEFAULT 'success', -- success, completion, failure
    wait_for_completion BOOLEAN DEFAULT true,
    timeout_seconds INTEGER,
    enabled BOOLEAN DEFAULT true,
    created_at TIMESTAMP DEFAULT NOW(),
    UNIQUE(workflow_id, depends_on_workflow_id),
    CHECK (workflow_id != depends_on_workflow_id)
);

CREATE INDEX idx_workflow_dependencies_workflow ON workflow_dependencies(workflow_id);
CREATE INDEX idx_workflow_dependencies_depends_on ON workflow_dependencies(depends_on_workflow_id);

-- Track dependency execution chains
CREATE TABLE execution_dependencies (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    execution_id UUID NOT NULL REFERENCES executions(id) ON DELETE CASCADE,
    depends_on_execution_id UUID NOT NULL REFERENCES executions(id) ON DELETE CASCADE,
    dependency_status VARCHAR(50) DEFAULT 'waiting', -- waiting, satisfied, failed, timeout
    created_at TIMESTAMP DEFAULT NOW(),
    resolved_at TIMESTAMP
);

CREATE INDEX idx_execution_dependencies_execution ON execution_dependencies(execution_id);
CREATE INDEX idx_execution_dependencies_depends_on ON execution_dependencies(depends_on_execution_id);

-- ============================================
-- Default Quotas for Existing Users
-- ============================================

INSERT INTO user_quotas (user_id, quota_type, limit_value, reset_at)
SELECT 
    id,
    'daily_executions',
    1000,
    NOW() + INTERVAL '1 day'
FROM users
ON CONFLICT (user_id, quota_type) DO NOTHING;

INSERT INTO user_quotas (user_id, quota_type, limit_value)
SELECT 
    id,
    'concurrent_executions',
    10
FROM users
ON CONFLICT (user_id, quota_type) DO NOTHING;

INSERT INTO user_quotas (user_id, quota_type, limit_value)
SELECT 
    id,
    'workflow_count',
    100
FROM users
ON CONFLICT (user_id, quota_type) DO NOTHING;

-- ============================================
-- Update existing executions with defaults
-- ============================================

UPDATE executions 
SET 
    priority = 5,
    queue_name = 'default',
    can_cancel = true,
    can_pause = true
WHERE priority IS NULL;

-- ============================================
-- Functions for quota management
-- ============================================

CREATE OR REPLACE FUNCTION check_user_quota(
    p_user_id UUID,
    p_quota_type VARCHAR
) RETURNS BOOLEAN AS $$
DECLARE
    v_limit INTEGER;
    v_usage INTEGER;
BEGIN
    SELECT limit_value, current_usage 
    INTO v_limit, v_usage
    FROM user_quotas
    WHERE user_id = p_user_id AND quota_type = p_quota_type;
    
    IF NOT FOUND THEN
        RETURN true; -- No quota set, allow
    END IF;
    
    RETURN v_usage < v_limit;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION increment_quota_usage(
    p_user_id UUID,
    p_quota_type VARCHAR
) RETURNS VOID AS $$
BEGIN
    UPDATE user_quotas
    SET 
        current_usage = current_usage + 1,
        updated_at = NOW()
    WHERE user_id = p_user_id AND quota_type = p_quota_type;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION reset_quota_if_needed(
    p_user_id UUID,
    p_quota_type VARCHAR
) RETURNS VOID AS $$
BEGIN
    UPDATE user_quotas
    SET 
        current_usage = 0,
        reset_at = CASE 
            WHEN p_quota_type = 'daily_executions' THEN NOW() + INTERVAL '1 day'
            WHEN p_quota_type = 'monthly_executions' THEN NOW() + INTERVAL '1 month'
            ELSE reset_at
        END,
        updated_at = NOW()
    WHERE user_id = p_user_id 
        AND quota_type = p_quota_type
        AND reset_at IS NOT NULL
        AND reset_at < NOW();
END;
$$ LANGUAGE plpgsql;

COMMENT ON TABLE workflow_variables IS 'Workflow-level environment variables and configuration';
COMMENT ON TABLE user_quotas IS 'Per-user execution quotas and limits';
COMMENT ON TABLE workflow_schedules IS 'Complex scheduling rules for workflows';
COMMENT ON TABLE workflow_dependencies IS 'Workflow execution dependencies and chains';
COMMENT ON TABLE execution_dependencies IS 'Tracks dependency resolution for executions';

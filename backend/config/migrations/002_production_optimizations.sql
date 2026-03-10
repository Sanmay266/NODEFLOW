-- Production Optimizations for NodeFlow
-- Run this in Supabase SQL Editor after the initial schema
-- Dashboard → SQL Editor → New Query → Paste & Run

-- ============================================
-- PART 1: COMPOSITE INDEXES FOR PERFORMANCE
-- ============================================

-- Workflows: User queries with filters
CREATE INDEX IF NOT EXISTS idx_workflows_user_active_updated 
ON workflows(user_id, is_active, updated_at DESC);

-- Executions: Most common query pattern
CREATE INDEX IF NOT EXISTS idx_executions_workflow_status_started 
ON executions(workflow_id, status, started_at DESC);

-- Executions: Active executions only (partial index)
CREATE INDEX IF NOT EXISTS idx_executions_active 
ON executions(workflow_id, started_at DESC) 
WHERE status IN ('running', 'pending', 'waiting');

-- Executions: Failed executions for debugging
CREATE INDEX IF NOT EXISTS idx_executions_failed 
ON executions(workflow_id, started_at DESC) 
WHERE status = 'failed';

-- Schedules: Active schedules lookup
CREATE INDEX IF NOT EXISTS idx_schedules_active_next 
ON workflow_schedules(is_active, last_execution) 
WHERE is_active = true;

-- Credentials: User lookup with type filter
CREATE INDEX IF NOT EXISTS idx_credentials_user_type 
ON credentials(user_id, type);

-- ============================================
-- PART 2: JSONB INDEXES FOR FAST QUERIES
-- ============================================

-- Workflows: Search within nodes (GIN index)
CREATE INDEX IF NOT EXISTS idx_workflows_nodes_gin 
ON workflows USING gin(nodes jsonb_path_ops);

-- Workflows: Search within connections
CREATE INDEX IF NOT EXISTS idx_workflows_connections_gin 
ON workflows USING gin(connections jsonb_path_ops);

-- Executions: Search within logs
CREATE INDEX IF NOT EXISTS idx_executions_logs_gin 
ON executions USING gin(logs jsonb_path_ops);

-- ============================================
-- PART 3: EXECUTION ARCHIVAL TABLE
-- ============================================

-- Create archive table for old executions
CREATE TABLE IF NOT EXISTS executions_archive (
  LIKE executions INCLUDING ALL
);

-- Add archive timestamp
ALTER TABLE executions_archive 
ADD COLUMN IF NOT EXISTS archived_at TIMESTAMPTZ DEFAULT NOW();

-- Create index on archive table
CREATE INDEX IF NOT EXISTS idx_executions_archive_workflow 
ON executions_archive(workflow_id, started_at DESC);

-- ============================================
-- PART 4: AUTOMATIC UPDATED_AT TRIGGERS
-- ============================================

-- Function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Apply to workflows
DROP TRIGGER IF EXISTS update_workflows_updated_at ON workflows;
CREATE TRIGGER update_workflows_updated_at
  BEFORE UPDATE ON workflows
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

-- Apply to executions
DROP TRIGGER IF EXISTS update_executions_updated_at ON executions;
CREATE TRIGGER update_executions_updated_at
  BEFORE UPDATE ON executions
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

-- Apply to credentials
DROP TRIGGER IF EXISTS update_credentials_updated_at ON credentials;
CREATE TRIGGER update_credentials_updated_at
  BEFORE UPDATE ON credentials
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

-- ============================================
-- PART 5: WORKFLOW VERSIONS TABLE
-- ============================================

CREATE TABLE IF NOT EXISTS workflow_versions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workflow_id UUID NOT NULL REFERENCES workflows(id) ON DELETE CASCADE,
  version_number INTEGER NOT NULL,
  nodes JSONB NOT NULL,
  connections JSONB NOT NULL,
  created_by UUID REFERENCES users(id),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  message TEXT,
  UNIQUE(workflow_id, version_number)
);

-- Index for version queries
CREATE INDEX IF NOT EXISTS idx_workflow_versions_workflow 
ON workflow_versions(workflow_id, version_number DESC);

-- ============================================
-- PART 6: HELPER FUNCTIONS
-- ============================================

-- Function to get table sizes
CREATE OR REPLACE FUNCTION get_table_sizes()
RETURNS TABLE(
  table_name TEXT,
  row_count BIGINT,
  total_size TEXT
) AS $$
BEGIN
  RETURN QUERY
  SELECT
    relname::TEXT,
    n_live_tup,
    pg_size_pretty(pg_total_relation_size(C.oid))
  FROM pg_class C
  LEFT JOIN pg_namespace N ON (N.oid = C.relnamespace)
  LEFT JOIN pg_stat_user_tables S ON (S.relid = C.oid)
  WHERE nspname = 'public'
    AND C.relkind = 'r'
  ORDER BY pg_total_relation_size(C.oid) DESC;
END;
$$ LANGUAGE plpgsql;

-- ============================================
-- PART 7: VACUUM SETTINGS
-- ============================================

-- Optimize autovacuum for high-write tables
ALTER TABLE executions SET (
  autovacuum_vacuum_scale_factor = 0.05,
  autovacuum_analyze_scale_factor = 0.02
);

ALTER TABLE workflows SET (
  autovacuum_vacuum_scale_factor = 0.1,
  autovacuum_analyze_scale_factor = 0.05
);

-- ============================================
-- VERIFICATION
-- ============================================

-- Check all indexes created
SELECT 
  tablename,
  indexname
FROM pg_indexes
WHERE schemaname = 'public'
ORDER BY tablename, indexname;

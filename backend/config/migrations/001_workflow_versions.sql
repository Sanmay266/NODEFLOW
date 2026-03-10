-- Migration: Create workflow_versions table for version history
-- Run this migration in your Supabase SQL editor

-- Create workflow_versions table
CREATE TABLE IF NOT EXISTS workflow_versions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workflow_id UUID NOT NULL REFERENCES workflows(id) ON DELETE CASCADE,
  version_number INTEGER NOT NULL,
  nodes JSONB DEFAULT '[]'::jsonb,
  connections JSONB DEFAULT '[]'::jsonb,
  user_id UUID NOT NULL,
  message TEXT DEFAULT '',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  
  -- Ensure unique version numbers per workflow
  UNIQUE(workflow_id, version_number)
);

-- Create indexes for efficient queries
CREATE INDEX IF NOT EXISTS idx_workflow_versions_workflow_id 
  ON workflow_versions(workflow_id);
CREATE INDEX IF NOT EXISTS idx_workflow_versions_created_at 
  ON workflow_versions(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_workflow_versions_user_id 
  ON workflow_versions(user_id);

-- Enable Row Level Security
ALTER TABLE workflow_versions ENABLE ROW LEVEL SECURITY;

-- Policy: Users can only access versions of their own workflows
CREATE POLICY "Users can view their workflow versions" ON workflow_versions
  FOR SELECT
  USING (
    workflow_id IN (
      SELECT id FROM workflows WHERE user_id = auth.uid()
    )
  );

CREATE POLICY "Users can create versions for their workflows" ON workflow_versions
  FOR INSERT
  WITH CHECK (
    workflow_id IN (
      SELECT id FROM workflows WHERE user_id = auth.uid()
    )
  );

CREATE POLICY "Users can delete versions of their workflows" ON workflow_versions
  FOR DELETE
  USING (
    workflow_id IN (
      SELECT id FROM workflows WHERE user_id = auth.uid()
    )
  );

-- Add state column to executions table for checkpointing (if not exists)
DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'executions' AND column_name = 'state'
  ) THEN
    ALTER TABLE executions ADD COLUMN state JSONB DEFAULT NULL;
  END IF;
END $$;

-- Add updated_at column to executions table (if not exists)
DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'executions' AND column_name = 'updated_at'
  ) THEN
    ALTER TABLE executions ADD COLUMN updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW();
  END IF;
END $$;

-- Create audit_logs table (if not exists)
CREATE TABLE IF NOT EXISTS audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  timestamp TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  event_type VARCHAR(100) NOT NULL,
  user_id UUID,
  user_email VARCHAR(255),
  action VARCHAR(100),
  resource VARCHAR(100),
  resource_id UUID,
  resource_name VARCHAR(255),
  changes JSONB,
  metadata JSONB DEFAULT '{}'::jsonb,
  ip VARCHAR(45),
  user_agent TEXT,
  session_id VARCHAR(255),
  success BOOLEAN DEFAULT true,
  error_message TEXT,
  duration INTEGER
);

-- Create indexes for audit_logs
CREATE INDEX IF NOT EXISTS idx_audit_logs_timestamp ON audit_logs(timestamp DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_user_id ON audit_logs(user_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_event_type ON audit_logs(event_type);
CREATE INDEX IF NOT EXISTS idx_audit_logs_resource ON audit_logs(resource, resource_id);

-- Grant access to authenticated users for their own audit logs
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own audit logs" ON audit_logs
  FOR SELECT
  USING (user_id = auth.uid());

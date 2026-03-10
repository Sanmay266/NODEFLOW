-- Migration: Execution Control Features
-- Adds support for execution priority, pause/resume, and enhanced cancellation

-- Add new columns to executions table for execution control
ALTER TABLE executions 
ADD COLUMN IF NOT EXISTS priority INTEGER DEFAULT 5,
ADD COLUMN IF NOT EXISTS paused_at TIMESTAMPTZ,
ADD COLUMN IF NOT EXISTS paused_by UUID REFERENCES auth.users(id),
ADD COLUMN IF NOT EXISTS resumed_at TIMESTAMPTZ,
ADD COLUMN IF NOT EXISTS resumed_by UUID REFERENCES auth.users(id),
ADD COLUMN IF NOT EXISTS cancelled_at TIMESTAMPTZ,
ADD COLUMN IF NOT EXISTS cancelled_by UUID REFERENCES auth.users(id),
ADD COLUMN IF NOT EXISTS cancellation_reason TEXT,
ADD COLUMN IF NOT EXISTS completed_nodes JSONB DEFAULT '[]'::jsonb,
ADD COLUMN IF NOT EXISTS last_node_id TEXT,
ADD COLUMN IF NOT EXISTS checkpoint_data JSONB,
ADD COLUMN IF NOT EXISTS timed_out BOOLEAN DEFAULT FALSE,
ADD COLUMN IF NOT EXISTS timeout_at TIMESTAMPTZ;

-- Create index for priority-based queries
CREATE INDEX IF NOT EXISTS idx_executions_priority ON executions(priority) WHERE status = 'pending' OR status = 'queued';

-- Create index for paused executions
CREATE INDEX IF NOT EXISTS idx_executions_paused ON executions(paused_at) WHERE status = 'paused';

-- Create execution queue table for priority-based scheduling
CREATE TABLE IF NOT EXISTS execution_queue (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    execution_id UUID REFERENCES executions(id) ON DELETE CASCADE,
    workflow_id UUID REFERENCES workflows(id) ON DELETE CASCADE,
    user_id UUID REFERENCES auth.users(id),
    priority INTEGER DEFAULT 5 CHECK (priority >= 0 AND priority <= 10),
    queued_at TIMESTAMPTZ DEFAULT NOW(),
    started_at TIMESTAMPTZ,
    status TEXT DEFAULT 'queued' CHECK (status IN ('queued', 'processing', 'completed', 'cancelled')),
    metadata JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Create indexes for queue management
CREATE INDEX IF NOT EXISTS idx_execution_queue_priority ON execution_queue(priority, queued_at) WHERE status = 'queued';
CREATE INDEX IF NOT EXISTS idx_execution_queue_workflow ON execution_queue(workflow_id);
CREATE INDEX IF NOT EXISTS idx_execution_queue_user ON execution_queue(user_id);

-- Create execution checkpoints table for pause/resume
CREATE TABLE IF NOT EXISTS execution_checkpoints (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    execution_id UUID REFERENCES executions(id) ON DELETE CASCADE,
    node_id TEXT NOT NULL,
    node_result JSONB,
    checkpoint_data JSONB,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_execution_checkpoints_execution ON execution_checkpoints(execution_id);

-- Add RLS policies for execution_queue
ALTER TABLE execution_queue ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own queue entries"
    ON execution_queue FOR SELECT
    USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own queue entries"
    ON execution_queue FOR INSERT
    WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own queue entries"
    ON execution_queue FOR UPDATE
    USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own queue entries"
    ON execution_queue FOR DELETE
    USING (auth.uid() = user_id);

-- Add RLS policies for execution_checkpoints
ALTER TABLE execution_checkpoints ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view checkpoints for their executions"
    ON execution_checkpoints FOR SELECT
    USING (
        EXISTS (
            SELECT 1 FROM executions e 
            WHERE e.id = execution_checkpoints.execution_id 
            AND e.user_id = auth.uid()
        )
    );

CREATE POLICY "Users can insert checkpoints for their executions"
    ON execution_checkpoints FOR INSERT
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM executions e 
            WHERE e.id = execution_checkpoints.execution_id 
            AND e.user_id = auth.uid()
        )
    );

-- Function to update execution queue timestamp
CREATE OR REPLACE FUNCTION update_execution_queue_timestamp()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger for execution_queue updated_at
DROP TRIGGER IF EXISTS execution_queue_updated_at ON execution_queue;
CREATE TRIGGER execution_queue_updated_at
    BEFORE UPDATE ON execution_queue
    FOR EACH ROW
    EXECUTE FUNCTION update_execution_queue_timestamp();

-- Comment on new columns
COMMENT ON COLUMN executions.priority IS 'Execution priority: 0=critical, 1=high, 5=normal, 10=low';
COMMENT ON COLUMN executions.paused_at IS 'Timestamp when execution was paused';
COMMENT ON COLUMN executions.paused_by IS 'User who paused the execution';
COMMENT ON COLUMN executions.resumed_at IS 'Timestamp when execution was resumed';
COMMENT ON COLUMN executions.resumed_by IS 'User who resumed the execution';
COMMENT ON COLUMN executions.cancelled_at IS 'Timestamp when execution was cancelled';
COMMENT ON COLUMN executions.cancelled_by IS 'User who cancelled the execution';
COMMENT ON COLUMN executions.cancellation_reason IS 'Reason for cancellation';
COMMENT ON COLUMN executions.completed_nodes IS 'Array of node IDs that completed before pause/cancel';
COMMENT ON COLUMN executions.last_node_id IS 'Last node that was executing when paused/cancelled';
COMMENT ON COLUMN executions.checkpoint_data IS 'Checkpoint data for resuming execution';
COMMENT ON COLUMN executions.timed_out IS 'Whether execution timed out';
COMMENT ON COLUMN executions.timeout_at IS 'Timestamp when execution timed out';

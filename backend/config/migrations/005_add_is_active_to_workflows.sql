-- Migration: Add is_active column to workflows table
-- Description: Adds a boolean column to track whether workflows are active/enabled
-- Date: 2024-12-27

-- Add is_active column with default value of false
ALTER TABLE workflows 
ADD COLUMN IF NOT EXISTS is_active BOOLEAN DEFAULT false NOT NULL;

-- Add index for faster queries filtering by active status
CREATE INDEX IF NOT EXISTS idx_workflows_is_active ON workflows(is_active);

-- Add composite index for user_id and is_active (common query pattern)
CREATE INDEX IF NOT EXISTS idx_workflows_user_active ON workflows(user_id, is_active);

-- Update existing workflows to be inactive by default (safe default)
UPDATE workflows 
SET is_active = false 
WHERE is_active IS NULL;

-- Add comment to column for documentation
COMMENT ON COLUMN workflows.is_active IS 'Indicates whether the workflow is active and can be executed';

-- Verify the migration
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 
    FROM information_schema.columns 
    WHERE table_name = 'workflows' 
    AND column_name = 'is_active'
  ) THEN
    RAISE NOTICE 'Migration successful: is_active column added to workflows table';
  ELSE
    RAISE EXCEPTION 'Migration failed: is_active column not found';
  END IF;
END $$;

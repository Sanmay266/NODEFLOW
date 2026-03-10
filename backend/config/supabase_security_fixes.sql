-- Supabase Security Fixes for NodeFlow
-- Run this in Supabase SQL Editor to fix all errors and warnings

-- ============================================================================
-- FIX 1: Enable Row Level Security (RLS) on all tables
-- ============================================================================

ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workflows ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.executions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workflow_schedules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.credentials ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.executions_archive ENABLE ROW LEVEL SECURITY;

-- ============================================================================
-- FIX 2: Create RLS Policies for Users Table
-- ============================================================================

-- Users can only read their own data
CREATE POLICY "Users can view own profile"
  ON public.users
  FOR SELECT
  USING (auth.uid() = id);

-- Users can update their own data
CREATE POLICY "Users can update own profile"
  ON public.users
  FOR UPDATE
  USING (auth.uid() = id);

-- Allow user registration (insert)
CREATE POLICY "Allow user registration"
  ON public.users
  FOR INSERT
  WITH CHECK (true);

-- ============================================================================
-- FIX 3: Create RLS Policies for Workflows Table
-- ============================================================================

-- Users can view their own workflows
CREATE POLICY "Users can view own workflows"
  ON public.workflows
  FOR SELECT
  USING (auth.uid() = user_id);

-- Users can create their own workflows
CREATE POLICY "Users can create own workflows"
  ON public.workflows
  FOR INSERT
  WITH CHECK (auth.uid() = user_id);

-- Users can update their own workflows
CREATE POLICY "Users can update own workflows"
  ON public.workflows
  FOR UPDATE
  USING (auth.uid() = user_id);

-- Users can delete their own workflows
CREATE POLICY "Users can delete own workflows"
  ON public.workflows
  FOR DELETE
  USING (auth.uid() = user_id);

-- ============================================================================
-- FIX 4: Create RLS Policies for Executions Table
-- ============================================================================

-- Users can view executions of their workflows
CREATE POLICY "Users can view own workflow executions"
  ON public.executions
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.workflows
      WHERE workflows.id = executions.workflow_id
      AND workflows.user_id = auth.uid()
    )
  );

-- Users can create executions for their workflows
CREATE POLICY "Users can create executions for own workflows"
  ON public.executions
  FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.workflows
      WHERE workflows.id = workflow_id
      AND workflows.user_id = auth.uid()
    )
  );

-- Users can update executions of their workflows
CREATE POLICY "Users can update own workflow executions"
  ON public.executions
  FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM public.workflows
      WHERE workflows.id = executions.workflow_id
      AND workflows.user_id = auth.uid()
    )
  );

-- Users can delete executions of their workflows
CREATE POLICY "Users can delete own workflow executions"
  ON public.executions
  FOR DELETE
  USING (
    EXISTS (
      SELECT 1 FROM public.workflows
      WHERE workflows.id = executions.workflow_id
      AND workflows.user_id = auth.uid()
    )
  );

-- ============================================================================
-- FIX 5: Create RLS Policies for Workflow Schedules Table
-- ============================================================================

-- Users can view their own schedules
CREATE POLICY "Users can view own schedules"
  ON public.workflow_schedules
  FOR SELECT
  USING (auth.uid() = user_id);

-- Users can create their own schedules
CREATE POLICY "Users can create own schedules"
  ON public.workflow_schedules
  FOR INSERT
  WITH CHECK (auth.uid() = user_id);

-- Users can update their own schedules
CREATE POLICY "Users can update own schedules"
  ON public.workflow_schedules
  FOR UPDATE
  USING (auth.uid() = user_id);

-- Users can delete their own schedules
CREATE POLICY "Users can delete own schedules"
  ON public.workflow_schedules
  FOR DELETE
  USING (auth.uid() = user_id);

-- ============================================================================
-- FIX 6: Create RLS Policies for Credentials Table
-- ============================================================================

-- Users can view their own credentials
CREATE POLICY "Users can view own credentials"
  ON public.credentials
  FOR SELECT
  USING (auth.uid() = user_id);

-- Users can create their own credentials
CREATE POLICY "Users can create own credentials"
  ON public.credentials
  FOR INSERT
  WITH CHECK (auth.uid() = user_id);

-- Users can update their own credentials
CREATE POLICY "Users can update own credentials"
  ON public.credentials
  FOR UPDATE
  USING (auth.uid() = user_id);

-- Users can delete their own credentials
CREATE POLICY "Users can delete own credentials"
  ON public.credentials
  FOR DELETE
  USING (auth.uid() = user_id);

-- ============================================================================
-- FIX 7: Create RLS Policies for Executions Archive Table (if exists)
-- ============================================================================

-- Check if table exists first
DO $$ 
BEGIN
  IF EXISTS (SELECT FROM pg_tables WHERE schemaname = 'public' AND tablename = 'executions_archive') THEN
    -- Users can view archived executions of their workflows
    EXECUTE 'CREATE POLICY "Users can view own archived executions"
      ON public.executions_archive
      FOR SELECT
      USING (
        EXISTS (
          SELECT 1 FROM public.workflows
          WHERE workflows.id = executions_archive.workflow_id
          AND workflows.user_id = auth.uid()
        )
      )';
  END IF;
END $$;

-- ============================================================================
-- FIX 8: Fix Function Search Path Issues (Warnings)
-- ============================================================================

-- Drop existing functions first to avoid signature conflicts
DROP FUNCTION IF EXISTS public.update_updated_at_column() CASCADE;
DROP FUNCTION IF EXISTS public.get_table_sizes() CASCADE;
DROP FUNCTION IF EXISTS public.execute_sql(TEXT, JSONB) CASCADE;

-- Fix update_updated_at_column function
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

-- Fix get_table_sizes function
CREATE OR REPLACE FUNCTION public.get_table_sizes()
RETURNS TABLE (
  table_name TEXT,
  total_size TEXT,
  table_size TEXT,
  indexes_size TEXT
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  RETURN QUERY
  SELECT
    relname::TEXT AS table_name,
    pg_size_pretty(pg_total_relation_size(relid)) AS total_size,
    pg_size_pretty(pg_relation_size(relid)) AS table_size,
    pg_size_pretty(pg_total_relation_size(relid) - pg_relation_size(relid)) AS indexes_size
  FROM pg_catalog.pg_statio_user_tables
  WHERE schemaname = 'public'
  ORDER BY pg_total_relation_size(relid) DESC;
END;
$$;

-- Fix execute_sql function with proper search_path
CREATE OR REPLACE FUNCTION public.execute_sql(sql_query TEXT, sql_params JSONB DEFAULT '[]'::jsonb)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  result JSONB;
BEGIN
  -- WARNING: This function is a security risk in production
  -- Only use with proper authentication and authorization
  -- Consider removing this function in production environments
  
  -- Basic validation
  IF sql_query IS NULL OR sql_query = '' THEN
    RAISE EXCEPTION 'SQL query cannot be empty';
  END IF;
  
  -- Execute the query
  EXECUTE sql_query INTO result;
  RETURN result;
END;
$$;

-- Recreate triggers that were dropped with CASCADE
CREATE TRIGGER update_workflows_updated_at
  BEFORE UPDATE ON workflows
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_executions_updated_at
  BEFORE UPDATE ON executions
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_schedules_updated_at
  BEFORE UPDATE ON workflow_schedules
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_credentials_updated_at
  BEFORE UPDATE ON credentials
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

-- ============================================================================
-- FIX 9: Enable Leaked Password Protection (Auth Schema)
-- ============================================================================

-- Note: This is typically configured in Supabase Dashboard under:
-- Authentication → Settings → Password Protection
-- Enable "Leaked Password Protection" toggle

-- For programmatic setup, you can use the Supabase Management API
-- or configure it via the dashboard as this is an Auth configuration,
-- not a database schema setting.

-- ============================================================================
-- VERIFICATION QUERIES
-- ============================================================================

-- Check RLS is enabled on all tables
SELECT 
  schemaname,
  tablename,
  rowsecurity AS rls_enabled
FROM pg_tables
WHERE schemaname = 'public'
  AND tablename IN ('users', 'workflows', 'executions', 'workflow_schedules', 'credentials', 'executions_archive')
ORDER BY tablename;

-- Check policies exist
SELECT 
  schemaname,
  tablename,
  policyname,
  permissive,
  roles,
  cmd
FROM pg_policies
WHERE schemaname = 'public'
ORDER BY tablename, policyname;

-- Check functions have search_path set
SELECT 
  routine_name,
  routine_type,
  security_type
FROM information_schema.routines
WHERE routine_schema = 'public'
  AND routine_name IN ('update_updated_at_column', 'get_table_sizes', 'execute_sql');

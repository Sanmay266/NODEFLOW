-- Scheduler schema alignment for existing Supabase projects.
-- Run this in Supabase SQL Editor if schedule creation fails because
-- workflow_schedules.execution_count or the increment RPC is missing.

ALTER TABLE public.workflow_schedules
ADD COLUMN IF NOT EXISTS workflow_id uuid,
ADD COLUMN IF NOT EXISTS user_id uuid,
ADD COLUMN IF NOT EXISTS name text,
ADD COLUMN IF NOT EXISTS cron_expression text,
ADD COLUMN IF NOT EXISTS timezone text DEFAULT 'UTC',
ADD COLUMN IF NOT EXISTS is_active boolean DEFAULT true,
ADD COLUMN IF NOT EXISTS max_executions integer,
ADD COLUMN IF NOT EXISTS execution_count integer DEFAULT 0,
ADD COLUMN IF NOT EXISTS last_execution timestamptz,
ADD COLUMN IF NOT EXISTS created_at timestamptz DEFAULT NOW(),
ADD COLUMN IF NOT EXISTS updated_at timestamptz DEFAULT NOW();

UPDATE public.workflow_schedules
SET is_active = true
WHERE is_active IS NULL;

UPDATE public.workflow_schedules
SET timezone = 'UTC'
WHERE timezone IS NULL;

UPDATE public.workflow_schedules
SET name = COALESCE(name, 'Schedule')
WHERE name IS NULL;

UPDATE public.workflow_schedules
SET cron_expression = COALESCE(cron_expression, '0 9 * * *')
WHERE cron_expression IS NULL;

UPDATE public.workflow_schedules
SET created_at = NOW()
WHERE created_at IS NULL;

UPDATE public.workflow_schedules
SET updated_at = NOW()
WHERE updated_at IS NULL;

UPDATE public.workflow_schedules
SET execution_count = 0
WHERE execution_count IS NULL;

ALTER TABLE public.workflow_schedules
ALTER COLUMN timezone SET DEFAULT 'UTC';

ALTER TABLE public.workflow_schedules
ALTER COLUMN is_active SET DEFAULT true;

ALTER TABLE public.workflow_schedules
ALTER COLUMN name SET DEFAULT 'Schedule';

ALTER TABLE public.workflow_schedules
ALTER COLUMN cron_expression SET DEFAULT '0 9 * * *';

ALTER TABLE public.workflow_schedules
ALTER COLUMN execution_count SET DEFAULT 0;

CREATE OR REPLACE FUNCTION public.increment_schedule_execution_count(p_schedule_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
	UPDATE public.workflow_schedules
	SET execution_count = COALESCE(execution_count, 0) + 1,
			last_execution = NOW(),
			updated_at = NOW()
	WHERE id = p_schedule_id;
END;
$$;

GRANT EXECUTE ON FUNCTION public.increment_schedule_execution_count(uuid) TO anon, authenticated, service_role;

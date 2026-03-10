ALTER TABLE public.workflow_templates 
ADD COLUMN IF NOT EXISTS icon text,
ADD COLUMN IF NOT EXISTS difficulty text,
ADD COLUMN IF NOT EXISTS estimated_time text,
ADD COLUMN IF NOT EXISTS tags jsonb,
ADD COLUMN IF NOT EXISTS use_cases jsonb,
ADD COLUMN IF NOT EXISTS features jsonb;

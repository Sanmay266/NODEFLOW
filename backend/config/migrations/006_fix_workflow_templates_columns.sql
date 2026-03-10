-- Migration: Add missing columns to workflow_templates table
-- These columns are required for the templates API and seed data to work correctly

ALTER TABLE public.workflow_templates ADD COLUMN IF NOT EXISTS icon TEXT;
ALTER TABLE public.workflow_templates ADD COLUMN IF NOT EXISTS difficulty TEXT;
ALTER TABLE public.workflow_templates ADD COLUMN IF NOT EXISTS estimated_time TEXT;
ALTER TABLE public.workflow_templates ADD COLUMN IF NOT EXISTS tags JSONB DEFAULT '[]'::jsonb;
ALTER TABLE public.workflow_templates ADD COLUMN IF NOT EXISTS use_cases JSONB DEFAULT '[]'::jsonb;
ALTER TABLE public.workflow_templates ADD COLUMN IF NOT EXISTS features JSONB DEFAULT '[]'::jsonb;

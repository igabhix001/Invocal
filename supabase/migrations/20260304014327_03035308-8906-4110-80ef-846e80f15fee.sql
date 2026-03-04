
-- Add source column to leads table
ALTER TABLE public.leads ADD COLUMN source text NOT NULL DEFAULT 'manual';

-- Backfill existing leads
UPDATE public.leads SET source = 'ai_agent' WHERE reason ILIKE '%ai agent%';
UPDATE public.leads SET source = 'csv' WHERE reason ILIKE '%csv%' AND source = 'manual';

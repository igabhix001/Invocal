
-- Add AI score and summary columns to leads
ALTER TABLE public.leads ADD COLUMN IF NOT EXISTS ai_score integer DEFAULT NULL;
ALTER TABLE public.leads ADD COLUMN IF NOT EXISTS ai_summary text DEFAULT NULL;

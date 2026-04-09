-- Add ThinkRight-specific child information columns to leads table

ALTER TABLE public.leads
  ADD COLUMN IF NOT EXISTS child_name text DEFAULT '',
  ADD COLUMN IF NOT EXISTS child_age text DEFAULT '',
  ADD COLUMN IF NOT EXISTS child_gender text DEFAULT '';

-- Create index for faster filtering by child name
CREATE INDEX IF NOT EXISTS idx_leads_child_name ON public.leads(child_name);

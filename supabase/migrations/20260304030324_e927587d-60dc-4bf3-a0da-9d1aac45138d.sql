
ALTER TABLE public.calls ADD COLUMN IF NOT EXISTS answered_by_machine boolean DEFAULT false;

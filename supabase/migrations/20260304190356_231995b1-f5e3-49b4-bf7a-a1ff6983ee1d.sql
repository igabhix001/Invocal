ALTER TABLE public.calls ADD COLUMN IF NOT EXISTS batch_call_id text;
ALTER TABLE public.calls ADD COLUMN IF NOT EXISTS call_successful boolean;
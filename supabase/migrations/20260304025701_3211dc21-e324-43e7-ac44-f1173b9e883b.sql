
-- Add disposition column to calls table
ALTER TABLE public.calls ADD COLUMN IF NOT EXISTS disposition text DEFAULT NULL;
ALTER TABLE public.calls ADD COLUMN IF NOT EXISTS retell_call_id text DEFAULT NULL;
ALTER TABLE public.calls ADD COLUMN IF NOT EXISTS call_status text DEFAULT 'completed';

-- Create active_calls table for real-time monitoring
CREATE TABLE public.active_calls (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  retell_call_id text NOT NULL,
  lead_id uuid REFERENCES public.leads(id) ON DELETE CASCADE,
  agent_id text,
  phone_number text,
  started_at timestamp with time zone NOT NULL DEFAULT now(),
  status text NOT NULL DEFAULT 'in-progress',
  user_id uuid NOT NULL,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

ALTER TABLE public.active_calls ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own active calls"
ON public.active_calls FOR SELECT
USING (user_id = auth.uid());

CREATE POLICY "Users can insert own active calls"
ON public.active_calls FOR INSERT
WITH CHECK (user_id = auth.uid());

CREATE POLICY "Users can update own active calls"
ON public.active_calls FOR UPDATE
USING (user_id = auth.uid());

CREATE POLICY "Users can delete own active calls"
ON public.active_calls FOR DELETE
USING (user_id = auth.uid());

CREATE POLICY "Admins can view all active calls"
ON public.active_calls FOR SELECT
USING (has_role(auth.uid(), 'admin'::app_role));

-- Allow service role (webhook) to manage active_calls and update calls
-- The webhook uses SUPABASE_SERVICE_ROLE_KEY which bypasses RLS

-- Enable realtime for active_calls
ALTER PUBLICATION supabase_realtime ADD TABLE public.active_calls;

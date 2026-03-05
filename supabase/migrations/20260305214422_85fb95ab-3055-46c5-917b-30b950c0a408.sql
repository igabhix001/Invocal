
-- Fix active_calls: convert RESTRICTIVE SELECT policies to PERMISSIVE
DROP POLICY IF EXISTS "Admins can view all active calls" ON public.active_calls;
DROP POLICY IF EXISTS "Users can view own active calls" ON public.active_calls;

CREATE POLICY "Admins can view all active calls"
  ON public.active_calls FOR SELECT
  TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Users can view own active calls"
  ON public.active_calls FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

-- Database indexes for performance
CREATE INDEX IF NOT EXISTS idx_leads_user_id_created ON public.leads(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_leads_phone ON public.leads(phone);
CREATE INDEX IF NOT EXISTS idx_calls_lead_id_created ON public.calls(lead_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_calls_retell_call_id ON public.calls(retell_call_id);
CREATE INDEX IF NOT EXISTS idx_calls_created_at ON public.calls(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_user_created ON public.audit_logs(user_id, created_at DESC);

-- Rate limit log table
CREATE TABLE IF NOT EXISTS public.rate_limit_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid,
  ip_address text,
  function_name text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.rate_limit_log ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS idx_rate_limit_lookup ON public.rate_limit_log(function_name, created_at DESC);

-- Auto-cleanup: delete entries older than 1 hour (will be called by functions)

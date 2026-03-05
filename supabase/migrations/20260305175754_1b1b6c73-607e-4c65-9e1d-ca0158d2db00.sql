
-- Fix calls table: drop all RESTRICTIVE policies and recreate as PERMISSIVE
DROP POLICY IF EXISTS "Admins can view all calls" ON public.calls;
DROP POLICY IF EXISTS "Users can view own calls" ON public.calls;
DROP POLICY IF EXISTS "Users can create calls for own leads" ON public.calls;
DROP POLICY IF EXISTS "Users can update own calls" ON public.calls;
DROP POLICY IF EXISTS "Users can delete own calls" ON public.calls;
DROP POLICY IF EXISTS "Admins can update all calls" ON public.calls;

CREATE POLICY "Admins can view all calls" ON public.calls FOR SELECT TO authenticated USING (has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Users can view own calls" ON public.calls FOR SELECT TO authenticated USING (is_lead_owner(lead_id));
CREATE POLICY "Users can create calls for own leads" ON public.calls FOR INSERT TO authenticated WITH CHECK (is_lead_owner(lead_id));
CREATE POLICY "Users can update own calls" ON public.calls FOR UPDATE TO authenticated USING (is_lead_owner(lead_id));
CREATE POLICY "Users can delete own calls" ON public.calls FOR DELETE TO authenticated USING (is_lead_owner(lead_id));
CREATE POLICY "Admins can update all calls" ON public.calls FOR UPDATE TO authenticated USING (has_role(auth.uid(), 'admin'::app_role));

-- Fix active_calls table: drop all RESTRICTIVE policies and recreate as PERMISSIVE
DROP POLICY IF EXISTS "Admins can view all active calls" ON public.active_calls;
DROP POLICY IF EXISTS "Users can view own active calls" ON public.active_calls;
DROP POLICY IF EXISTS "Users can insert own active calls" ON public.active_calls;
DROP POLICY IF EXISTS "Users can update own active calls" ON public.active_calls;
DROP POLICY IF EXISTS "Users can delete own active calls" ON public.active_calls;

CREATE POLICY "Admins can view all active calls" ON public.active_calls FOR SELECT TO authenticated USING (has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Users can view own active calls" ON public.active_calls FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "Users can insert own active calls" ON public.active_calls FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());
CREATE POLICY "Users can update own active calls" ON public.active_calls FOR UPDATE TO authenticated USING (user_id = auth.uid());
CREATE POLICY "Users can delete own active calls" ON public.active_calls FOR DELETE TO authenticated USING (user_id = auth.uid());

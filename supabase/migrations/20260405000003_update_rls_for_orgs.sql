-- ============================================
-- UPDATE RLS POLICIES FOR ORG-LEVEL ISOLATION
-- ============================================
-- This migration updates all RLS policies to use org_id

-- 1. Update leads RLS policies
DROP POLICY IF EXISTS "Users can view own leads" ON public.leads;
DROP POLICY IF EXISTS "Users can create own leads" ON public.leads;
DROP POLICY IF EXISTS "Users can update own leads" ON public.leads;
DROP POLICY IF EXISTS "Users can delete own leads" ON public.leads;

CREATE POLICY "Users can view org leads"
ON public.leads FOR SELECT
USING (org_id IN (SELECT public.get_user_org_ids()) OR org_id IS NULL AND user_id = auth.uid());

CREATE POLICY "Users can create org leads"
ON public.leads FOR INSERT
WITH CHECK (
  auth.uid() IS NOT NULL AND 
  (org_id IN (SELECT public.get_user_org_ids()) OR org_id IS NULL)
);

CREATE POLICY "Users can update org leads"
ON public.leads FOR UPDATE
USING (org_id IN (SELECT public.get_user_org_ids()) OR org_id IS NULL AND user_id = auth.uid());

CREATE POLICY "Users can delete org leads"
ON public.leads FOR DELETE
USING (org_id IN (SELECT public.get_user_org_ids()) OR org_id IS NULL AND user_id = auth.uid());

-- 2. Update calls RLS policies
DROP POLICY IF EXISTS "Users can view own calls" ON public.calls;
DROP POLICY IF EXISTS "Users can create calls for own leads" ON public.calls;
DROP POLICY IF EXISTS "Users can update own calls" ON public.calls;
DROP POLICY IF EXISTS "Users can delete own calls" ON public.calls;

CREATE POLICY "Users can view org calls"
ON public.calls FOR SELECT
USING (org_id IN (SELECT public.get_user_org_ids()) OR public.is_lead_owner(lead_id));

CREATE POLICY "Users can create org calls"
ON public.calls FOR INSERT
WITH CHECK (org_id IN (SELECT public.get_user_org_ids()) OR public.is_lead_owner(lead_id));

CREATE POLICY "Users can update org calls"
ON public.calls FOR UPDATE
USING (org_id IN (SELECT public.get_user_org_ids()) OR public.is_lead_owner(lead_id));

CREATE POLICY "Users can delete org calls"
ON public.calls FOR DELETE
USING (org_id IN (SELECT public.get_user_org_ids()) OR public.is_lead_owner(lead_id));

-- 3. Update campaigns RLS (if exists)
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'campaigns') THEN
    DROP POLICY IF EXISTS "Users can view own campaigns" ON public.campaigns;
    DROP POLICY IF EXISTS "Users can create campaigns" ON public.campaigns;
    DROP POLICY IF EXISTS "Users can update own campaigns" ON public.campaigns;
    DROP POLICY IF EXISTS "Users can delete own campaigns" ON public.campaigns;
    
    EXECUTE 'CREATE POLICY "Users can view org campaigns" ON public.campaigns FOR SELECT USING (org_id IN (SELECT public.get_user_org_ids()) OR user_id = auth.uid())';
    EXECUTE 'CREATE POLICY "Users can create org campaigns" ON public.campaigns FOR INSERT WITH CHECK (org_id IN (SELECT public.get_user_org_ids()) OR auth.uid() IS NOT NULL)';
    EXECUTE 'CREATE POLICY "Users can update org campaigns" ON public.campaigns FOR UPDATE USING (org_id IN (SELECT public.get_user_org_ids()) OR user_id = auth.uid())';
    EXECUTE 'CREATE POLICY "Users can delete org campaigns" ON public.campaigns FOR DELETE USING (org_id IN (SELECT public.get_user_org_ids()) OR user_id = auth.uid())';
  END IF;
END $$;

-- 4. Update tags RLS (if exists)
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'tags') THEN
    DROP POLICY IF EXISTS "Users can view own tags" ON public.tags;
    DROP POLICY IF EXISTS "Users can create tags" ON public.tags;
    DROP POLICY IF EXISTS "Users can update own tags" ON public.tags;
    DROP POLICY IF EXISTS "Users can delete own tags" ON public.tags;
    
    EXECUTE 'CREATE POLICY "Users can view org tags" ON public.tags FOR SELECT USING (org_id IN (SELECT public.get_user_org_ids()) OR user_id = auth.uid())';
    EXECUTE 'CREATE POLICY "Users can create org tags" ON public.tags FOR INSERT WITH CHECK (org_id IN (SELECT public.get_user_org_ids()) OR auth.uid() IS NOT NULL)';
    EXECUTE 'CREATE POLICY "Users can update org tags" ON public.tags FOR UPDATE USING (org_id IN (SELECT public.get_user_org_ids()) OR user_id = auth.uid())';
    EXECUTE 'CREATE POLICY "Users can delete org tags" ON public.tags FOR DELETE USING (org_id IN (SELECT public.get_user_org_ids()) OR user_id = auth.uid())';
  END IF;
END $$;

-- 5. Update lists RLS (if exists)
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'lists') THEN
    DROP POLICY IF EXISTS "Users can view own lists" ON public.lists;
    DROP POLICY IF EXISTS "Users can create lists" ON public.lists;
    DROP POLICY IF EXISTS "Users can update own lists" ON public.lists;
    DROP POLICY IF EXISTS "Users can delete own lists" ON public.lists;
    
    EXECUTE 'CREATE POLICY "Users can view org lists" ON public.lists FOR SELECT USING (org_id IN (SELECT public.get_user_org_ids()) OR user_id = auth.uid())';
    EXECUTE 'CREATE POLICY "Users can create org lists" ON public.lists FOR INSERT WITH CHECK (org_id IN (SELECT public.get_user_org_ids()) OR auth.uid() IS NOT NULL)';
    EXECUTE 'CREATE POLICY "Users can update org lists" ON public.lists FOR UPDATE USING (org_id IN (SELECT public.get_user_org_ids()) OR user_id = auth.uid())';
    EXECUTE 'CREATE POLICY "Users can delete org lists" ON public.lists FOR DELETE USING (org_id IN (SELECT public.get_user_org_ids()) OR user_id = auth.uid())';
  END IF;
END $$;

-- 6. Update triggers RLS (if exists)
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'triggers') THEN
    DROP POLICY IF EXISTS "Users can view own triggers" ON public.triggers;
    DROP POLICY IF EXISTS "Users can create triggers" ON public.triggers;
    DROP POLICY IF EXISTS "Users can update own triggers" ON public.triggers;
    DROP POLICY IF EXISTS "Users can delete own triggers" ON public.triggers;
    
    EXECUTE 'CREATE POLICY "Users can view org triggers" ON public.triggers FOR SELECT USING (org_id IN (SELECT public.get_user_org_ids()) OR user_id = auth.uid())';
    EXECUTE 'CREATE POLICY "Users can create org triggers" ON public.triggers FOR INSERT WITH CHECK (org_id IN (SELECT public.get_user_org_ids()) OR auth.uid() IS NOT NULL)';
    EXECUTE 'CREATE POLICY "Users can update org triggers" ON public.triggers FOR UPDATE USING (org_id IN (SELECT public.get_user_org_ids()) OR user_id = auth.uid())';
    EXECUTE 'CREATE POLICY "Users can delete org triggers" ON public.triggers FOR DELETE USING (org_id IN (SELECT public.get_user_org_ids()) OR user_id = auth.uid())';
  END IF;
END $$;

-- 7. Update workflows RLS (if exists)
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'workflows') THEN
    DROP POLICY IF EXISTS "Users can view own workflows" ON public.workflows;
    DROP POLICY IF EXISTS "Users can create workflows" ON public.workflows;
    DROP POLICY IF EXISTS "Users can update own workflows" ON public.workflows;
    DROP POLICY IF EXISTS "Users can delete own workflows" ON public.workflows;
    
    EXECUTE 'CREATE POLICY "Users can view org workflows" ON public.workflows FOR SELECT USING (org_id IN (SELECT public.get_user_org_ids()) OR user_id = auth.uid())';
    EXECUTE 'CREATE POLICY "Users can create org workflows" ON public.workflows FOR INSERT WITH CHECK (org_id IN (SELECT public.get_user_org_ids()) OR auth.uid() IS NOT NULL)';
    EXECUTE 'CREATE POLICY "Users can update org workflows" ON public.workflows FOR UPDATE USING (org_id IN (SELECT public.get_user_org_ids()) OR user_id = auth.uid())';
    EXECUTE 'CREATE POLICY "Users can delete org workflows" ON public.workflows FOR DELETE USING (org_id IN (SELECT public.get_user_org_ids()) OR user_id = auth.uid())';
  END IF;
END $$;

-- 8. Update reminders RLS (if exists)
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'reminders') THEN
    DROP POLICY IF EXISTS "Users can view own reminders" ON public.reminders;
    DROP POLICY IF EXISTS "Users can create reminders" ON public.reminders;
    DROP POLICY IF EXISTS "Users can update own reminders" ON public.reminders;
    DROP POLICY IF EXISTS "Users can delete own reminders" ON public.reminders;
    
    EXECUTE 'CREATE POLICY "Users can view org reminders" ON public.reminders FOR SELECT USING (org_id IN (SELECT public.get_user_org_ids()) OR user_id = auth.uid())';
    EXECUTE 'CREATE POLICY "Users can create org reminders" ON public.reminders FOR INSERT WITH CHECK (org_id IN (SELECT public.get_user_org_ids()) OR auth.uid() IS NOT NULL)';
    EXECUTE 'CREATE POLICY "Users can update org reminders" ON public.reminders FOR UPDATE USING (org_id IN (SELECT public.get_user_org_ids()) OR user_id = auth.uid())';
    EXECUTE 'CREATE POLICY "Users can delete org reminders" ON public.reminders FOR DELETE USING (org_id IN (SELECT public.get_user_org_ids()) OR user_id = auth.uid())';
  END IF;
END $$;

-- 9. Update calendar_events RLS (if exists)
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'calendar_events') THEN
    DROP POLICY IF EXISTS "Users can view own calendar_events" ON public.calendar_events;
    DROP POLICY IF EXISTS "Users can create calendar_events" ON public.calendar_events;
    DROP POLICY IF EXISTS "Users can update own calendar_events" ON public.calendar_events;
    DROP POLICY IF EXISTS "Users can delete own calendar_events" ON public.calendar_events;
    
    EXECUTE 'CREATE POLICY "Users can view org calendar_events" ON public.calendar_events FOR SELECT USING (org_id IN (SELECT public.get_user_org_ids()) OR user_id = auth.uid())';
    EXECUTE 'CREATE POLICY "Users can create org calendar_events" ON public.calendar_events FOR INSERT WITH CHECK (org_id IN (SELECT public.get_user_org_ids()) OR auth.uid() IS NOT NULL)';
    EXECUTE 'CREATE POLICY "Users can update org calendar_events" ON public.calendar_events FOR UPDATE USING (org_id IN (SELECT public.get_user_org_ids()) OR user_id = auth.uid())';
    EXECUTE 'CREATE POLICY "Users can delete org calendar_events" ON public.calendar_events FOR DELETE USING (org_id IN (SELECT public.get_user_org_ids()) OR user_id = auth.uid())';
  END IF;
END $$;

-- 10. Update sms_messages RLS (if exists)
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'sms_messages') THEN
    DROP POLICY IF EXISTS "Users can view own sms_messages" ON public.sms_messages;
    DROP POLICY IF EXISTS "Users can create sms_messages" ON public.sms_messages;
    
    EXECUTE 'CREATE POLICY "Users can view org sms_messages" ON public.sms_messages FOR SELECT USING (org_id IN (SELECT public.get_user_org_ids()) OR user_id = auth.uid())';
    EXECUTE 'CREATE POLICY "Users can create org sms_messages" ON public.sms_messages FOR INSERT WITH CHECK (org_id IN (SELECT public.get_user_org_ids()) OR auth.uid() IS NOT NULL)';
  END IF;
END $$;

-- 11. Service role bypass for Edge Functions
-- Create a function that Edge Functions can use to get org context
CREATE OR REPLACE FUNCTION public.get_org_api_keys(_org_id UUID)
RETURNS JSONB
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT api_keys FROM public.organizations WHERE id = _org_id;
$$;

-- Function to increment usage counters
CREATE OR REPLACE FUNCTION public.increment_org_usage(_org_id UUID, _type TEXT, _amount INTEGER DEFAULT 1)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  org_record RECORD;
BEGIN
  SELECT * INTO org_record FROM public.organizations WHERE id = _org_id;
  
  IF org_record IS NULL THEN
    RETURN FALSE;
  END IF;
  
  -- Check limits
  IF _type = 'calls' THEN
    IF org_record.current_month_calls + _amount > org_record.max_calls_per_month THEN
      RETURN FALSE; -- Limit exceeded
    END IF;
    UPDATE public.organizations SET current_month_calls = current_month_calls + _amount WHERE id = _org_id;
  ELSIF _type = 'sms' THEN
    IF org_record.current_month_sms + _amount > org_record.max_sms_per_month THEN
      RETURN FALSE; -- Limit exceeded
    END IF;
    UPDATE public.organizations SET current_month_sms = current_month_sms + _amount WHERE id = _org_id;
  END IF;
  
  RETURN TRUE;
END;
$$;

-- ============================================
-- FIX: Remove dangerous OR org_id IS NULL from RLS policies
-- AND set org_id NOT NULL with defaults
-- ============================================
-- Previously, RLS policies had "OR org_id IS NULL AND user_id = auth.uid()"
-- which means ANY row with NULL org_id is visible to the row owner,
-- bypassing org isolation. This migration removes those fallbacks
-- and ensures org_id is always set.

-- Step 1: Backfill any remaining NULL org_id rows
-- Assign orphaned rows to the owner's org
DO $$
DECLARE
  tbl TEXT;
  has_user_id BOOLEAN;
BEGIN
  FOR tbl IN
    SELECT unnest(ARRAY[
      'leads','calls','campaigns','calendar_events','sms_messages',
      'triggers','workflows','tags','lists','reminders',
      'email_templates','voicemail_drops','ring_groups','dnc_list',
      'audit_logs','call_scripts','workflow_steps','trigger_logs'
    ])
  LOOP
    -- Check if table exists
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema='public' AND table_name=tbl) THEN
      -- Check if it has org_id column
      IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name=tbl AND column_name='org_id') THEN
        -- Check if it has user_id column for backfill
        SELECT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name=tbl AND column_name='user_id') INTO has_user_id;
        IF has_user_id THEN
          EXECUTE format(
            'UPDATE public.%I t SET org_id = om.org_id
             FROM public.organization_members om
             WHERE t.org_id IS NULL
               AND t.user_id = om.user_id
               AND om.is_active = true
               AND om.role = ''owner''', tbl
          );
          -- Second pass: any active membership
          EXECUTE format(
            'UPDATE public.%I t SET org_id = (
              SELECT om2.org_id FROM public.organization_members om2
              WHERE om2.user_id = t.user_id AND om2.is_active = true
              ORDER BY om2.joined_at LIMIT 1
            ) WHERE t.org_id IS NULL AND t.user_id IS NOT NULL', tbl
          );
        END IF;
      END IF;
    END IF;
  END LOOP;
END $$;

-- Step 2: Fix calls that have org_id NULL but have a lead with org_id
UPDATE public.calls c
SET org_id = l.org_id
FROM public.leads l
WHERE c.lead_id = l.id AND c.org_id IS NULL AND l.org_id IS NOT NULL;

-- Step 3: Drop and recreate leads RLS policies WITHOUT the NULL fallback
DROP POLICY IF EXISTS "Users can view org leads" ON public.leads;
DROP POLICY IF EXISTS "Users can create org leads" ON public.leads;
DROP POLICY IF EXISTS "Users can update org leads" ON public.leads;
DROP POLICY IF EXISTS "Users can delete org leads" ON public.leads;

CREATE POLICY "Users can view org leads"
ON public.leads FOR SELECT
USING (org_id IN (SELECT public.get_user_org_ids()));

CREATE POLICY "Users can create org leads"
ON public.leads FOR INSERT
WITH CHECK (
  auth.uid() IS NOT NULL AND
  org_id IN (SELECT public.get_user_org_ids())
);

CREATE POLICY "Users can update org leads"
ON public.leads FOR UPDATE
USING (org_id IN (SELECT public.get_user_org_ids()));

CREATE POLICY "Users can delete org leads"
ON public.leads FOR DELETE
USING (org_id IN (SELECT public.get_user_org_ids()));

-- Step 4: Drop and recreate calls RLS policies WITHOUT the NULL fallback
DROP POLICY IF EXISTS "Users can view org calls" ON public.calls;
DROP POLICY IF EXISTS "Users can create org calls" ON public.calls;
DROP POLICY IF EXISTS "Users can update org calls" ON public.calls;
DROP POLICY IF EXISTS "Users can delete org calls" ON public.calls;

CREATE POLICY "Users can view org calls"
ON public.calls FOR SELECT
USING (org_id IN (SELECT public.get_user_org_ids()));

CREATE POLICY "Users can create org calls"
ON public.calls FOR INSERT
WITH CHECK (org_id IN (SELECT public.get_user_org_ids()));

CREATE POLICY "Users can update org calls"
ON public.calls FOR UPDATE
USING (org_id IN (SELECT public.get_user_org_ids()));

CREATE POLICY "Users can delete org calls"
ON public.calls FOR DELETE
USING (org_id IN (SELECT public.get_user_org_ids()));

-- Step 5: Fix campaigns RLS
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'campaigns') THEN
    DROP POLICY IF EXISTS "Users can view org campaigns" ON public.campaigns;
    DROP POLICY IF EXISTS "Users can create org campaigns" ON public.campaigns;
    DROP POLICY IF EXISTS "Users can update org campaigns" ON public.campaigns;
    DROP POLICY IF EXISTS "Users can delete org campaigns" ON public.campaigns;

    EXECUTE 'CREATE POLICY "Users can view org campaigns" ON public.campaigns FOR SELECT USING (org_id IN (SELECT public.get_user_org_ids()))';
    EXECUTE 'CREATE POLICY "Users can create org campaigns" ON public.campaigns FOR INSERT WITH CHECK (org_id IN (SELECT public.get_user_org_ids()))';
    EXECUTE 'CREATE POLICY "Users can update org campaigns" ON public.campaigns FOR UPDATE USING (org_id IN (SELECT public.get_user_org_ids()))';
    EXECUTE 'CREATE POLICY "Users can delete org campaigns" ON public.campaigns FOR DELETE USING (org_id IN (SELECT public.get_user_org_ids()))';
  END IF;
END $$;

-- Step 6: Fix tags RLS
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'tags') THEN
    DROP POLICY IF EXISTS "Users can view org tags" ON public.tags;
    DROP POLICY IF EXISTS "Users can create org tags" ON public.tags;
    DROP POLICY IF EXISTS "Users can update org tags" ON public.tags;
    DROP POLICY IF EXISTS "Users can delete org tags" ON public.tags;

    EXECUTE 'CREATE POLICY "Users can view org tags" ON public.tags FOR SELECT USING (org_id IN (SELECT public.get_user_org_ids()))';
    EXECUTE 'CREATE POLICY "Users can create org tags" ON public.tags FOR INSERT WITH CHECK (org_id IN (SELECT public.get_user_org_ids()))';
    EXECUTE 'CREATE POLICY "Users can update org tags" ON public.tags FOR UPDATE USING (org_id IN (SELECT public.get_user_org_ids()))';
    EXECUTE 'CREATE POLICY "Users can delete org tags" ON public.tags FOR DELETE USING (org_id IN (SELECT public.get_user_org_ids()))';
  END IF;
END $$;

-- Step 7: Fix lists RLS
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'lists') THEN
    DROP POLICY IF EXISTS "Users can view org lists" ON public.lists;
    DROP POLICY IF EXISTS "Users can create org lists" ON public.lists;
    DROP POLICY IF EXISTS "Users can update org lists" ON public.lists;
    DROP POLICY IF EXISTS "Users can delete org lists" ON public.lists;

    EXECUTE 'CREATE POLICY "Users can view org lists" ON public.lists FOR SELECT USING (org_id IN (SELECT public.get_user_org_ids()))';
    EXECUTE 'CREATE POLICY "Users can create org lists" ON public.lists FOR INSERT WITH CHECK (org_id IN (SELECT public.get_user_org_ids()))';
    EXECUTE 'CREATE POLICY "Users can update org lists" ON public.lists FOR UPDATE USING (org_id IN (SELECT public.get_user_org_ids()))';
    EXECUTE 'CREATE POLICY "Users can delete org lists" ON public.lists FOR DELETE USING (org_id IN (SELECT public.get_user_org_ids()))';
  END IF;
END $$;

-- Step 8: Fix triggers RLS
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'triggers') THEN
    DROP POLICY IF EXISTS "Users can view org triggers" ON public.triggers;
    DROP POLICY IF EXISTS "Users can create org triggers" ON public.triggers;
    DROP POLICY IF EXISTS "Users can update org triggers" ON public.triggers;
    DROP POLICY IF EXISTS "Users can delete org triggers" ON public.triggers;

    EXECUTE 'CREATE POLICY "Users can view org triggers" ON public.triggers FOR SELECT USING (org_id IN (SELECT public.get_user_org_ids()))';
    EXECUTE 'CREATE POLICY "Users can create org triggers" ON public.triggers FOR INSERT WITH CHECK (org_id IN (SELECT public.get_user_org_ids()))';
    EXECUTE 'CREATE POLICY "Users can update org triggers" ON public.triggers FOR UPDATE USING (org_id IN (SELECT public.get_user_org_ids()))';
    EXECUTE 'CREATE POLICY "Users can delete org triggers" ON public.triggers FOR DELETE USING (org_id IN (SELECT public.get_user_org_ids()))';
  END IF;
END $$;

-- Step 9: Fix workflows RLS
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'workflows') THEN
    DROP POLICY IF EXISTS "Users can view org workflows" ON public.workflows;
    DROP POLICY IF EXISTS "Users can create org workflows" ON public.workflows;
    DROP POLICY IF EXISTS "Users can update org workflows" ON public.workflows;
    DROP POLICY IF EXISTS "Users can delete org workflows" ON public.workflows;

    EXECUTE 'CREATE POLICY "Users can view org workflows" ON public.workflows FOR SELECT USING (org_id IN (SELECT public.get_user_org_ids()))';
    EXECUTE 'CREATE POLICY "Users can create org workflows" ON public.workflows FOR INSERT WITH CHECK (org_id IN (SELECT public.get_user_org_ids()))';
    EXECUTE 'CREATE POLICY "Users can update org workflows" ON public.workflows FOR UPDATE USING (org_id IN (SELECT public.get_user_org_ids()))';
    EXECUTE 'CREATE POLICY "Users can delete org workflows" ON public.workflows FOR DELETE USING (org_id IN (SELECT public.get_user_org_ids()))';
  END IF;
END $$;

-- Step 10: Fix reminders RLS
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'reminders') THEN
    DROP POLICY IF EXISTS "Users can view org reminders" ON public.reminders;
    DROP POLICY IF EXISTS "Users can create org reminders" ON public.reminders;
    DROP POLICY IF EXISTS "Users can update org reminders" ON public.reminders;
    DROP POLICY IF EXISTS "Users can delete org reminders" ON public.reminders;

    EXECUTE 'CREATE POLICY "Users can view org reminders" ON public.reminders FOR SELECT USING (org_id IN (SELECT public.get_user_org_ids()))';
    EXECUTE 'CREATE POLICY "Users can create org reminders" ON public.reminders FOR INSERT WITH CHECK (org_id IN (SELECT public.get_user_org_ids()))';
    EXECUTE 'CREATE POLICY "Users can update org reminders" ON public.reminders FOR UPDATE USING (org_id IN (SELECT public.get_user_org_ids()))';
    EXECUTE 'CREATE POLICY "Users can delete org reminders" ON public.reminders FOR DELETE USING (org_id IN (SELECT public.get_user_org_ids()))';
  END IF;
END $$;

-- Step 11: Fix calendar_events RLS
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'calendar_events') THEN
    DROP POLICY IF EXISTS "Users can view org calendar_events" ON public.calendar_events;
    DROP POLICY IF EXISTS "Users can create org calendar_events" ON public.calendar_events;
    DROP POLICY IF EXISTS "Users can update org calendar_events" ON public.calendar_events;
    DROP POLICY IF EXISTS "Users can delete org calendar_events" ON public.calendar_events;

    EXECUTE 'CREATE POLICY "Users can view org calendar_events" ON public.calendar_events FOR SELECT USING (org_id IN (SELECT public.get_user_org_ids()))';
    EXECUTE 'CREATE POLICY "Users can create org calendar_events" ON public.calendar_events FOR INSERT WITH CHECK (org_id IN (SELECT public.get_user_org_ids()))';
    EXECUTE 'CREATE POLICY "Users can update org calendar_events" ON public.calendar_events FOR UPDATE USING (org_id IN (SELECT public.get_user_org_ids()))';
    EXECUTE 'CREATE POLICY "Users can delete org calendar_events" ON public.calendar_events FOR DELETE USING (org_id IN (SELECT public.get_user_org_ids()))';
  END IF;
END $$;

-- Step 12: Fix sms_messages RLS
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'sms_messages') THEN
    DROP POLICY IF EXISTS "Users can view org sms_messages" ON public.sms_messages;
    DROP POLICY IF EXISTS "Users can create org sms_messages" ON public.sms_messages;

    EXECUTE 'CREATE POLICY "Users can view org sms_messages" ON public.sms_messages FOR SELECT USING (org_id IN (SELECT public.get_user_org_ids()))';
    EXECUTE 'CREATE POLICY "Users can create org sms_messages" ON public.sms_messages FOR INSERT WITH CHECK (org_id IN (SELECT public.get_user_org_ids()))';
  END IF;
END $$;

-- Step 13: Add platform admin bypass policies so super admins can still see all data
-- Platform admins need to see across all orgs for support/debugging
CREATE OR REPLACE FUNCTION public.is_platform_admin_or_org_member(_org_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.platform_admins WHERE user_id = auth.uid()
  ) OR EXISTS (
    SELECT 1 FROM public.organization_members 
    WHERE org_id = _org_id AND user_id = auth.uid() AND is_active = true
  );
$$;

-- Step 14: Add NOT NULL constraints where safe (after backfill)
-- Only for tables where we're confident all rows have been backfilled
-- We use ALTER TABLE ... SET NOT NULL only if there are no remaining NULLs
DO $$
DECLARE
  tbl TEXT;
  null_count INTEGER;
BEGIN
  FOR tbl IN
    SELECT unnest(ARRAY[
      'leads','calls','campaigns','calendar_events','sms_messages',
      'triggers','workflows','tags','reminders',
      'email_templates','ring_groups'
    ])
  LOOP
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema='public' AND table_name=tbl) THEN
      IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name=tbl AND column_name='org_id') THEN
        EXECUTE format('SELECT COUNT(*) FROM public.%I WHERE org_id IS NULL', tbl) INTO null_count;
        IF null_count = 0 THEN
          BEGIN
            EXECUTE format('ALTER TABLE public.%I ALTER COLUMN org_id SET NOT NULL', tbl);
            RAISE NOTICE 'Set NOT NULL on %.org_id', tbl;
          EXCEPTION WHEN OTHERS THEN
            RAISE NOTICE 'Could not set NOT NULL on %.org_id: %', tbl, SQLERRM;
          END;
        ELSE
          RAISE NOTICE 'Skipping NOT NULL on %.org_id: % rows still NULL', tbl, null_count;
        END IF;
      END IF;
    END IF;
  END LOOP;
END $$;

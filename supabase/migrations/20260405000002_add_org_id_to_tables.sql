-- ============================================
-- ADD org_id TO ALL EXISTING TABLES
-- ============================================
-- This migration adds organization isolation to all data tables

-- 1. Add org_id to leads table
ALTER TABLE public.leads ADD COLUMN IF NOT EXISTS org_id UUID REFERENCES public.organizations(id) ON DELETE CASCADE;
CREATE INDEX IF NOT EXISTS idx_leads_org_id ON public.leads(org_id);

-- 2. Add org_id to calls table
ALTER TABLE public.calls ADD COLUMN IF NOT EXISTS org_id UUID REFERENCES public.organizations(id) ON DELETE CASCADE;
CREATE INDEX IF NOT EXISTS idx_calls_org_id ON public.calls(org_id);

-- 3. Add org_id to campaigns table (if exists)
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'campaigns') THEN
    ALTER TABLE public.campaigns ADD COLUMN IF NOT EXISTS org_id UUID REFERENCES public.organizations(id) ON DELETE CASCADE;
    CREATE INDEX IF NOT EXISTS idx_campaigns_org_id ON public.campaigns(org_id);
  END IF;
END $$;

-- 4. Add org_id to calendar_events table (if exists)
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'calendar_events') THEN
    ALTER TABLE public.calendar_events ADD COLUMN IF NOT EXISTS org_id UUID REFERENCES public.organizations(id) ON DELETE CASCADE;
    CREATE INDEX IF NOT EXISTS idx_calendar_events_org_id ON public.calendar_events(org_id);
  END IF;
END $$;

-- 5. Add org_id to sms_messages table (if exists)
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'sms_messages') THEN
    ALTER TABLE public.sms_messages ADD COLUMN IF NOT EXISTS org_id UUID REFERENCES public.organizations(id) ON DELETE CASCADE;
    CREATE INDEX IF NOT EXISTS idx_sms_messages_org_id ON public.sms_messages(org_id);
  END IF;
END $$;

-- 6. Add org_id to triggers table (if exists)
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'triggers') THEN
    ALTER TABLE public.triggers ADD COLUMN IF NOT EXISTS org_id UUID REFERENCES public.organizations(id) ON DELETE CASCADE;
    CREATE INDEX IF NOT EXISTS idx_triggers_org_id ON public.triggers(org_id);
  END IF;
END $$;

-- 7. Add org_id to workflows table (if exists)
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'workflows') THEN
    ALTER TABLE public.workflows ADD COLUMN IF NOT EXISTS org_id UUID REFERENCES public.organizations(id) ON DELETE CASCADE;
    CREATE INDEX IF NOT EXISTS idx_workflows_org_id ON public.workflows(org_id);
  END IF;
END $$;

-- 8. Add org_id to tags table (if exists)
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'tags') THEN
    ALTER TABLE public.tags ADD COLUMN IF NOT EXISTS org_id UUID REFERENCES public.organizations(id) ON DELETE CASCADE;
    CREATE INDEX IF NOT EXISTS idx_tags_org_id ON public.tags(org_id);
  END IF;
END $$;

-- 9. Add org_id to lists table (if exists)
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'lists') THEN
    ALTER TABLE public.lists ADD COLUMN IF NOT EXISTS org_id UUID REFERENCES public.organizations(id) ON DELETE CASCADE;
    CREATE INDEX IF NOT EXISTS idx_lists_org_id ON public.lists(org_id);
  END IF;
END $$;

-- 10. Add org_id to reminders table (if exists)
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'reminders') THEN
    ALTER TABLE public.reminders ADD COLUMN IF NOT EXISTS org_id UUID REFERENCES public.organizations(id) ON DELETE CASCADE;
    CREATE INDEX IF NOT EXISTS idx_reminders_org_id ON public.reminders(org_id);
  END IF;
END $$;

-- 11. Add org_id to email_templates table (if exists)
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'email_templates') THEN
    ALTER TABLE public.email_templates ADD COLUMN IF NOT EXISTS org_id UUID REFERENCES public.organizations(id) ON DELETE CASCADE;
    CREATE INDEX IF NOT EXISTS idx_email_templates_org_id ON public.email_templates(org_id);
  END IF;
END $$;

-- 12. Add org_id to voicemail_drops table (if exists)
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'voicemail_drops') THEN
    ALTER TABLE public.voicemail_drops ADD COLUMN IF NOT EXISTS org_id UUID REFERENCES public.organizations(id) ON DELETE CASCADE;
    CREATE INDEX IF NOT EXISTS idx_voicemail_drops_org_id ON public.voicemail_drops(org_id);
  END IF;
END $$;

-- 13. Add org_id to ring_groups table (if exists)
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'ring_groups') THEN
    ALTER TABLE public.ring_groups ADD COLUMN IF NOT EXISTS org_id UUID REFERENCES public.organizations(id) ON DELETE CASCADE;
    CREATE INDEX IF NOT EXISTS idx_ring_groups_org_id ON public.ring_groups(org_id);
  END IF;
END $$;

-- 14. Add org_id to dnc_list table (if exists)
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'dnc_list') THEN
    ALTER TABLE public.dnc_list ADD COLUMN IF NOT EXISTS org_id UUID REFERENCES public.organizations(id) ON DELETE CASCADE;
    CREATE INDEX IF NOT EXISTS idx_dnc_list_org_id ON public.dnc_list(org_id);
  END IF;
END $$;

-- 15. Add org_id to audit_logs table (if exists)
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'audit_logs') THEN
    ALTER TABLE public.audit_logs ADD COLUMN IF NOT EXISTS org_id UUID REFERENCES public.organizations(id) ON DELETE CASCADE;
    CREATE INDEX IF NOT EXISTS idx_audit_logs_org_id ON public.audit_logs(org_id);
  END IF;
END $$;

-- 16. Add org_id to call_scripts table (if exists)
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'call_scripts') THEN
    ALTER TABLE public.call_scripts ADD COLUMN IF NOT EXISTS org_id UUID REFERENCES public.organizations(id) ON DELETE CASCADE;
    CREATE INDEX IF NOT EXISTS idx_call_scripts_org_id ON public.call_scripts(org_id);
  END IF;
END $$;

-- 17. Add org_id to workflow_steps table (if exists)
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'workflow_steps') THEN
    ALTER TABLE public.workflow_steps ADD COLUMN IF NOT EXISTS org_id UUID REFERENCES public.organizations(id) ON DELETE CASCADE;
    CREATE INDEX IF NOT EXISTS idx_workflow_steps_org_id ON public.workflow_steps(org_id);
  END IF;
END $$;

-- 18. Add org_id to trigger_logs table (if exists)
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'trigger_logs') THEN
    ALTER TABLE public.trigger_logs ADD COLUMN IF NOT EXISTS org_id UUID REFERENCES public.organizations(id) ON DELETE CASCADE;
    CREATE INDEX IF NOT EXISTS idx_trigger_logs_org_id ON public.trigger_logs(org_id);
  END IF;
END $$;

-- 19. Backfill org_id for existing data
-- This function will assign existing user data to their organization
CREATE OR REPLACE FUNCTION public.backfill_org_ids()
RETURNS void AS $$
DECLARE
  r RECORD;
BEGIN
  -- For each user, get their org and update their data
  FOR r IN 
    SELECT om.user_id, om.org_id 
    FROM public.organization_members om 
    WHERE om.role = 'owner'
  LOOP
    -- Update leads
    UPDATE public.leads SET org_id = r.org_id WHERE user_id = r.user_id AND org_id IS NULL;
    
    -- Update other tables that have user_id
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'campaigns' AND column_name = 'user_id') THEN
      EXECUTE format('UPDATE public.campaigns SET org_id = $1 WHERE user_id = $2 AND org_id IS NULL') USING r.org_id, r.user_id;
    END IF;
    
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'tags' AND column_name = 'user_id') THEN
      EXECUTE format('UPDATE public.tags SET org_id = $1 WHERE user_id = $2 AND org_id IS NULL') USING r.org_id, r.user_id;
    END IF;
    
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'lists' AND column_name = 'user_id') THEN
      EXECUTE format('UPDATE public.lists SET org_id = $1 WHERE user_id = $2 AND org_id IS NULL') USING r.org_id, r.user_id;
    END IF;
    
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'triggers' AND column_name = 'user_id') THEN
      EXECUTE format('UPDATE public.triggers SET org_id = $1 WHERE user_id = $2 AND org_id IS NULL') USING r.org_id, r.user_id;
    END IF;
    
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'workflows' AND column_name = 'user_id') THEN
      EXECUTE format('UPDATE public.workflows SET org_id = $1 WHERE user_id = $2 AND org_id IS NULL') USING r.org_id, r.user_id;
    END IF;
    
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'reminders' AND column_name = 'user_id') THEN
      EXECUTE format('UPDATE public.reminders SET org_id = $1 WHERE user_id = $2 AND org_id IS NULL') USING r.org_id, r.user_id;
    END IF;
    
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'email_templates' AND column_name = 'user_id') THEN
      EXECUTE format('UPDATE public.email_templates SET org_id = $1 WHERE user_id = $2 AND org_id IS NULL') USING r.org_id, r.user_id;
    END IF;
  END LOOP;
  
  -- Update calls based on lead's org_id
  UPDATE public.calls c
  SET org_id = l.org_id
  FROM public.leads l
  WHERE c.lead_id = l.id AND c.org_id IS NULL AND l.org_id IS NOT NULL;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Run backfill (will be no-op on fresh install)
SELECT public.backfill_org_ids();

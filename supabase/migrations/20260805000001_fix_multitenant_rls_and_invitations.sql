-- ============================================================
-- FIX 1: Upgrade is_sub_account_member to also grant access
--         to agency owners, so they can see their own data.
-- ============================================================
CREATE OR REPLACE FUNCTION public.is_sub_account_member(_user_id uuid, _sub_account_id uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT EXISTS (
    -- Direct member
    SELECT 1 FROM public.sub_account_members
    WHERE user_id = _user_id AND sub_account_id = _sub_account_id
  )
  OR EXISTS (
    -- Agency owner of the sub-account's parent agency
    SELECT 1
    FROM public.sub_accounts sa
    JOIN public.agencies ag ON ag.id = sa.agency_id
    WHERE sa.id = _sub_account_id
      AND ag.owner_user_id = _user_id
  )
$$;

-- ============================================================
-- FIX 2: Apply sub-account RLS policies to the 9 data tables
--         that were missing them (contact_lists, workflows,
--         triggers, sms_messages, email_templates,
--         voicemail_templates, calendar_events, tags,
--         dnc_numbers).
-- ============================================================

-- Enable RLS on tables that were missing it
ALTER TABLE public.contact_lists    ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workflows        ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.triggers         ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sms_messages     ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.email_templates  ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.calendar_events  ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tags             ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.dnc_numbers      ENABLE ROW LEVEL SECURITY;

-- Conditionally enable voicemail_templates if table exists
DO $$
BEGIN
  IF EXISTS (SELECT FROM information_schema.tables WHERE table_name = 'voicemail_templates') THEN
    EXECUTE 'ALTER TABLE public.voicemail_templates ENABLE ROW LEVEL SECURITY';
  END IF;
END
$$;

-- Helper macro: create all 4 CRUD policies for a table scoped to sub_account_id
-- contact_lists
DROP POLICY IF EXISTS "sub_account_members_contact_lists_select" ON public.contact_lists;
DROP POLICY IF EXISTS "sub_account_members_contact_lists_insert" ON public.contact_lists;
DROP POLICY IF EXISTS "sub_account_members_contact_lists_update" ON public.contact_lists;
DROP POLICY IF EXISTS "sub_account_members_contact_lists_delete" ON public.contact_lists;

CREATE POLICY "sub_account_members_contact_lists_select" ON public.contact_lists FOR SELECT
  USING (sub_account_id IS NULL OR is_sub_account_member(auth.uid(), sub_account_id));
CREATE POLICY "sub_account_members_contact_lists_insert" ON public.contact_lists FOR INSERT
  WITH CHECK (sub_account_id IS NULL OR is_sub_account_member(auth.uid(), sub_account_id));
CREATE POLICY "sub_account_members_contact_lists_update" ON public.contact_lists FOR UPDATE
  USING (sub_account_id IS NULL OR is_sub_account_member(auth.uid(), sub_account_id));
CREATE POLICY "sub_account_members_contact_lists_delete" ON public.contact_lists FOR DELETE
  USING (sub_account_id IS NULL OR is_sub_account_member(auth.uid(), sub_account_id));

-- workflows
DROP POLICY IF EXISTS "sub_account_members_workflows_select" ON public.workflows;
DROP POLICY IF EXISTS "sub_account_members_workflows_insert" ON public.workflows;
DROP POLICY IF EXISTS "sub_account_members_workflows_update" ON public.workflows;
DROP POLICY IF EXISTS "sub_account_members_workflows_delete" ON public.workflows;

CREATE POLICY "sub_account_members_workflows_select" ON public.workflows FOR SELECT
  USING (sub_account_id IS NULL OR is_sub_account_member(auth.uid(), sub_account_id));
CREATE POLICY "sub_account_members_workflows_insert" ON public.workflows FOR INSERT
  WITH CHECK (sub_account_id IS NULL OR is_sub_account_member(auth.uid(), sub_account_id));
CREATE POLICY "sub_account_members_workflows_update" ON public.workflows FOR UPDATE
  USING (sub_account_id IS NULL OR is_sub_account_member(auth.uid(), sub_account_id));
CREATE POLICY "sub_account_members_workflows_delete" ON public.workflows FOR DELETE
  USING (sub_account_id IS NULL OR is_sub_account_member(auth.uid(), sub_account_id));

-- triggers
DROP POLICY IF EXISTS "sub_account_members_triggers_select" ON public.triggers;
DROP POLICY IF EXISTS "sub_account_members_triggers_insert" ON public.triggers;
DROP POLICY IF EXISTS "sub_account_members_triggers_update" ON public.triggers;
DROP POLICY IF EXISTS "sub_account_members_triggers_delete" ON public.triggers;

CREATE POLICY "sub_account_members_triggers_select" ON public.triggers FOR SELECT
  USING (sub_account_id IS NULL OR is_sub_account_member(auth.uid(), sub_account_id));
CREATE POLICY "sub_account_members_triggers_insert" ON public.triggers FOR INSERT
  WITH CHECK (sub_account_id IS NULL OR is_sub_account_member(auth.uid(), sub_account_id));
CREATE POLICY "sub_account_members_triggers_update" ON public.triggers FOR UPDATE
  USING (sub_account_id IS NULL OR is_sub_account_member(auth.uid(), sub_account_id));
CREATE POLICY "sub_account_members_triggers_delete" ON public.triggers FOR DELETE
  USING (sub_account_id IS NULL OR is_sub_account_member(auth.uid(), sub_account_id));

-- sms_messages
DROP POLICY IF EXISTS "sub_account_members_sms_messages_select" ON public.sms_messages;
DROP POLICY IF EXISTS "sub_account_members_sms_messages_insert" ON public.sms_messages;
DROP POLICY IF EXISTS "sub_account_members_sms_messages_update" ON public.sms_messages;
DROP POLICY IF EXISTS "sub_account_members_sms_messages_delete" ON public.sms_messages;

CREATE POLICY "sub_account_members_sms_messages_select" ON public.sms_messages FOR SELECT
  USING (sub_account_id IS NULL OR is_sub_account_member(auth.uid(), sub_account_id));
CREATE POLICY "sub_account_members_sms_messages_insert" ON public.sms_messages FOR INSERT
  WITH CHECK (sub_account_id IS NULL OR is_sub_account_member(auth.uid(), sub_account_id));
CREATE POLICY "sub_account_members_sms_messages_update" ON public.sms_messages FOR UPDATE
  USING (sub_account_id IS NULL OR is_sub_account_member(auth.uid(), sub_account_id));
CREATE POLICY "sub_account_members_sms_messages_delete" ON public.sms_messages FOR DELETE
  USING (sub_account_id IS NULL OR is_sub_account_member(auth.uid(), sub_account_id));

-- email_templates
DROP POLICY IF EXISTS "sub_account_members_email_templates_select" ON public.email_templates;
DROP POLICY IF EXISTS "sub_account_members_email_templates_insert" ON public.email_templates;
DROP POLICY IF EXISTS "sub_account_members_email_templates_update" ON public.email_templates;
DROP POLICY IF EXISTS "sub_account_members_email_templates_delete" ON public.email_templates;

CREATE POLICY "sub_account_members_email_templates_select" ON public.email_templates FOR SELECT
  USING (sub_account_id IS NULL OR is_sub_account_member(auth.uid(), sub_account_id));
CREATE POLICY "sub_account_members_email_templates_insert" ON public.email_templates FOR INSERT
  WITH CHECK (sub_account_id IS NULL OR is_sub_account_member(auth.uid(), sub_account_id));
CREATE POLICY "sub_account_members_email_templates_update" ON public.email_templates FOR UPDATE
  USING (sub_account_id IS NULL OR is_sub_account_member(auth.uid(), sub_account_id));
CREATE POLICY "sub_account_members_email_templates_delete" ON public.email_templates FOR DELETE
  USING (sub_account_id IS NULL OR is_sub_account_member(auth.uid(), sub_account_id));

-- calendar_events
DROP POLICY IF EXISTS "sub_account_members_calendar_events_select" ON public.calendar_events;
DROP POLICY IF EXISTS "sub_account_members_calendar_events_insert" ON public.calendar_events;
DROP POLICY IF EXISTS "sub_account_members_calendar_events_update" ON public.calendar_events;
DROP POLICY IF EXISTS "sub_account_members_calendar_events_delete" ON public.calendar_events;

CREATE POLICY "sub_account_members_calendar_events_select" ON public.calendar_events FOR SELECT
  USING (sub_account_id IS NULL OR is_sub_account_member(auth.uid(), sub_account_id));
CREATE POLICY "sub_account_members_calendar_events_insert" ON public.calendar_events FOR INSERT
  WITH CHECK (sub_account_id IS NULL OR is_sub_account_member(auth.uid(), sub_account_id));
CREATE POLICY "sub_account_members_calendar_events_update" ON public.calendar_events FOR UPDATE
  USING (sub_account_id IS NULL OR is_sub_account_member(auth.uid(), sub_account_id));
CREATE POLICY "sub_account_members_calendar_events_delete" ON public.calendar_events FOR DELETE
  USING (sub_account_id IS NULL OR is_sub_account_member(auth.uid(), sub_account_id));

-- tags
DROP POLICY IF EXISTS "sub_account_members_tags_select" ON public.tags;
DROP POLICY IF EXISTS "sub_account_members_tags_insert" ON public.tags;
DROP POLICY IF EXISTS "sub_account_members_tags_update" ON public.tags;
DROP POLICY IF EXISTS "sub_account_members_tags_delete" ON public.tags;

CREATE POLICY "sub_account_members_tags_select" ON public.tags FOR SELECT
  USING (sub_account_id IS NULL OR is_sub_account_member(auth.uid(), sub_account_id));
CREATE POLICY "sub_account_members_tags_insert" ON public.tags FOR INSERT
  WITH CHECK (sub_account_id IS NULL OR is_sub_account_member(auth.uid(), sub_account_id));
CREATE POLICY "sub_account_members_tags_update" ON public.tags FOR UPDATE
  USING (sub_account_id IS NULL OR is_sub_account_member(auth.uid(), sub_account_id));
CREATE POLICY "sub_account_members_tags_delete" ON public.tags FOR DELETE
  USING (sub_account_id IS NULL OR is_sub_account_member(auth.uid(), sub_account_id));

-- dnc_numbers
DROP POLICY IF EXISTS "sub_account_members_dnc_numbers_select" ON public.dnc_numbers;
DROP POLICY IF EXISTS "sub_account_members_dnc_numbers_insert" ON public.dnc_numbers;
DROP POLICY IF EXISTS "sub_account_members_dnc_numbers_update" ON public.dnc_numbers;
DROP POLICY IF EXISTS "sub_account_members_dnc_numbers_delete" ON public.dnc_numbers;

CREATE POLICY "sub_account_members_dnc_numbers_select" ON public.dnc_numbers FOR SELECT
  USING (sub_account_id IS NULL OR is_sub_account_member(auth.uid(), sub_account_id));
CREATE POLICY "sub_account_members_dnc_numbers_insert" ON public.dnc_numbers FOR INSERT
  WITH CHECK (sub_account_id IS NULL OR is_sub_account_member(auth.uid(), sub_account_id));
CREATE POLICY "sub_account_members_dnc_numbers_update" ON public.dnc_numbers FOR UPDATE
  USING (sub_account_id IS NULL OR is_sub_account_member(auth.uid(), sub_account_id));
CREATE POLICY "sub_account_members_dnc_numbers_delete" ON public.dnc_numbers FOR DELETE
  USING (sub_account_id IS NULL OR is_sub_account_member(auth.uid(), sub_account_id));

-- voicemail_templates (conditional)
DO $$
BEGIN
  IF EXISTS (SELECT FROM information_schema.tables WHERE table_name = 'voicemail_templates') THEN
    EXECUTE 'DROP POLICY IF EXISTS "sub_account_members_voicemail_select" ON public.voicemail_templates';
    EXECUTE 'DROP POLICY IF EXISTS "sub_account_members_voicemail_insert" ON public.voicemail_templates';
    EXECUTE 'DROP POLICY IF EXISTS "sub_account_members_voicemail_update" ON public.voicemail_templates';
    EXECUTE 'DROP POLICY IF EXISTS "sub_account_members_voicemail_delete" ON public.voicemail_templates';

    EXECUTE 'CREATE POLICY "sub_account_members_voicemail_select" ON public.voicemail_templates FOR SELECT
      USING (sub_account_id IS NULL OR is_sub_account_member(auth.uid(), sub_account_id))';
    EXECUTE 'CREATE POLICY "sub_account_members_voicemail_insert" ON public.voicemail_templates FOR INSERT
      WITH CHECK (sub_account_id IS NULL OR is_sub_account_member(auth.uid(), sub_account_id))';
    EXECUTE 'CREATE POLICY "sub_account_members_voicemail_update" ON public.voicemail_templates FOR UPDATE
      USING (sub_account_id IS NULL OR is_sub_account_member(auth.uid(), sub_account_id))';
    EXECUTE 'CREATE POLICY "sub_account_members_voicemail_delete" ON public.voicemail_templates FOR DELETE
      USING (sub_account_id IS NULL OR is_sub_account_member(auth.uid(), sub_account_id))';
  END IF;
END
$$;

-- ============================================================
-- FIX 3: Add sub_account_id to team_invitations so accepted
--         invites are correctly scoped to a sub-account.
-- ============================================================
ALTER TABLE public.team_invitations
  ADD COLUMN IF NOT EXISTS sub_account_id uuid REFERENCES public.sub_accounts(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_team_invitations_sub_account ON public.team_invitations(sub_account_id);

-- ============================================================
-- FIX 4: Auto-assign agency owner as admin member of every
--         sub-account they create, via a trigger.
-- ============================================================
CREATE OR REPLACE FUNCTION public.auto_add_owner_as_sub_account_member()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_owner_id uuid;
BEGIN
  -- Find the owner of the parent agency
  SELECT owner_user_id INTO v_owner_id
  FROM public.agencies
  WHERE id = NEW.agency_id;

  IF v_owner_id IS NOT NULL THEN
    INSERT INTO public.sub_account_members (sub_account_id, user_id, role)
    VALUES (NEW.id, v_owner_id, 'admin')
    ON CONFLICT (sub_account_id, user_id) DO NOTHING;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_auto_add_owner_as_member ON public.sub_accounts;
CREATE TRIGGER trg_auto_add_owner_as_member
  AFTER INSERT ON public.sub_accounts
  FOR EACH ROW EXECUTE FUNCTION public.auto_add_owner_as_sub_account_member();

-- ============================================================
-- FIX 5: Add pg_cron schedule for process-retry-queue so 
--         delayed workflow steps actually execute.
--         Requires pg_cron extension enabled in Supabase.
-- ============================================================
DO $do$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_cron') THEN
    -- Remove existing schedule if any
    PERFORM cron.unschedule('process-retry-queue');
    -- Schedule every minute
    PERFORM cron.schedule(
      'process-retry-queue',
      '* * * * *',
      $cron$
        SELECT net.http_post(
          url := current_setting('app.supabase_url', true) || '/functions/v1/process-retry-queue',
          headers := jsonb_build_object(
            'Content-Type', 'application/json',
            'Authorization', 'Bearer ' || current_setting('app.service_role_key', true)
          ),
          body := '{}'::jsonb
        ) AS request_id;
      $cron$
    );
    RAISE NOTICE 'pg_cron job scheduled for process-retry-queue';
  ELSE
    RAISE NOTICE 'pg_cron not available — schedule process-retry-queue manually via Supabase Dashboard';
  END IF;
EXCEPTION WHEN OTHERS THEN
  RAISE NOTICE 'pg_cron setup skipped: %', SQLERRM;
END;
$do$;


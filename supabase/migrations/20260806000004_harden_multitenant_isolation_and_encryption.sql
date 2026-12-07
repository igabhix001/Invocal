-- ============================================================================
-- 20260806000004_harden_multitenant_isolation_and_encryption.sql
-- Authoritative RLS Isolation, Suspension Enforcement, Secure Invites,
-- Agency Retell Encryption Lockdown, Cross-Agency Integrity, & Retention Purge
-- ============================================================================

-- 0. Ensure campaigns supports selecting/storing a Retell agent_id
ALTER TABLE public.campaigns
  ADD COLUMN IF NOT EXISTS agent_id text;

-- 1. Backfill agency_id across all tenant-scoped tables from sub_accounts
UPDATE public.leads t SET agency_id = sa.agency_id FROM public.sub_accounts sa WHERE t.sub_account_id = sa.id AND t.agency_id IS NULL;
UPDATE public.calls t SET agency_id = sa.agency_id FROM public.sub_accounts sa WHERE t.sub_account_id = sa.id AND t.agency_id IS NULL;
UPDATE public.campaigns t SET agency_id = sa.agency_id FROM public.sub_accounts sa WHERE t.sub_account_id = sa.id AND t.agency_id IS NULL;
UPDATE public.contact_lists t SET agency_id = sa.agency_id FROM public.sub_accounts sa WHERE t.sub_account_id = sa.id AND t.agency_id IS NULL;
UPDATE public.calendar_events t SET agency_id = sa.agency_id FROM public.sub_accounts sa WHERE t.sub_account_id = sa.id AND t.agency_id IS NULL;
UPDATE public.tags t SET agency_id = sa.agency_id FROM public.sub_accounts sa WHERE t.sub_account_id = sa.id AND t.agency_id IS NULL;
UPDATE public.email_templates t SET agency_id = sa.agency_id FROM public.sub_accounts sa WHERE t.sub_account_id = sa.id AND t.agency_id IS NULL;
UPDATE public.workflows t SET agency_id = sa.agency_id FROM public.sub_accounts sa WHERE t.sub_account_id = sa.id AND t.agency_id IS NULL;
UPDATE public.triggers t SET agency_id = sa.agency_id FROM public.sub_accounts sa WHERE t.sub_account_id = sa.id AND t.agency_id IS NULL;
UPDATE public.dnc_numbers t SET agency_id = sa.agency_id FROM public.sub_accounts sa WHERE t.sub_account_id = sa.id AND t.agency_id IS NULL;
UPDATE public.sms_messages t SET agency_id = sa.agency_id FROM public.sub_accounts sa WHERE t.sub_account_id = sa.id AND t.agency_id IS NULL;

-- 2. Enforce agency_id <-> sub_account_id consistency at DB write layer
CREATE OR REPLACE FUNCTION public.sync_agency_id_from_sub_account()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_agency_id uuid;
BEGIN
  IF NEW.sub_account_id IS NOT NULL THEN
    SELECT agency_id INTO v_agency_id
    FROM public.sub_accounts
    WHERE id = NEW.sub_account_id;

    IF v_agency_id IS NULL THEN
      RAISE EXCEPTION 'Invalid sub_account_id: %', NEW.sub_account_id;
    END IF;

    IF NEW.agency_id IS NOT NULL AND NEW.agency_id <> v_agency_id THEN
      RAISE EXCEPTION 'Cross-agency sub_account_id mismatch (agency_id %, expected %)', NEW.agency_id, v_agency_id;
    END IF;

    NEW.agency_id := v_agency_id;
  END IF;
  RETURN NEW;
END;
$$;

DO $$
DECLARE
  tbl text;
  tables text[] := ARRAY[
    'leads', 'calls', 'campaigns', 'contact_lists', 'calendar_events',
    'tags', 'email_templates', 'workflows', 'triggers', 'dnc_numbers', 'sms_messages'
  ];
BEGIN
  FOREACH tbl IN ARRAY tables LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS trg_sync_agency_%I ON public.%I', tbl, tbl);
    EXECUTE format(
      'CREATE TRIGGER trg_sync_agency_%I BEFORE INSERT OR UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.sync_agency_id_from_sub_account()',
      tbl, tbl
    );
  END LOOP;
END;
$$;

-- 3. Tenant lifecycle helpers
CREATE OR REPLACE FUNCTION public.is_agency_active(_agency_id uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.agencies
    WHERE id = _agency_id
      AND status = 'active'
      AND deleted_at IS NULL
  );
$$;

CREATE OR REPLACE FUNCTION public.is_user_tenant_blocked(_user_id uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT
    CASE
      WHEN public.is_super_admin(_user_id) THEN false
      -- Agency owner blocked if their agency is suspended or soft-deleted
      WHEN EXISTS (
        SELECT 1 FROM public.agencies
        WHERE owner_user_id = _user_id
          AND (status <> 'active' OR deleted_at IS NOT NULL)
      ) AND NOT EXISTS (
        SELECT 1 FROM public.agencies
        WHERE owner_user_id = _user_id
          AND status = 'active'
          AND deleted_at IS NULL
      ) THEN true
      -- Operator blocked if they have sub-account memberships and NONE are active under an active agency
      WHEN EXISTS (
        SELECT 1 FROM public.sub_account_members WHERE user_id = _user_id
      ) AND NOT EXISTS (
        SELECT 1
        FROM public.sub_account_members sam
        JOIN public.sub_accounts sa ON sa.id = sam.sub_account_id
        JOIN public.agencies ag ON ag.id = sa.agency_id
        WHERE sam.user_id = _user_id
          AND sa.status = 'active'
          AND sa.deleted_at IS NULL
          AND ag.status = 'active'
          AND ag.deleted_at IS NULL
      ) AND NOT EXISTS (
        SELECT 1 FROM public.agencies
        WHERE owner_user_id = _user_id
          AND status = 'active'
          AND deleted_at IS NULL
      ) THEN true
      ELSE false
    END;
$$;

-- Upgrade is_sub_account_member:
-- - Agency suspended/soft_deleted locks out BOTH owners and operators
-- - Sub-account suspended locks out operators while data remains intact & visible to active agency owner
-- - Sub-account soft_deleted locks out both owners and operators via app queries
CREATE OR REPLACE FUNCTION public.is_sub_account_member(_user_id uuid, _sub_account_id uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.sub_account_members sam
    JOIN public.sub_accounts sa ON sa.id = sam.sub_account_id
    JOIN public.agencies ag ON ag.id = sa.agency_id
    WHERE sam.user_id = _user_id
      AND sam.sub_account_id = _sub_account_id
      AND sa.status = 'active'
      AND sa.deleted_at IS NULL
      AND ag.status = 'active'
      AND ag.deleted_at IS NULL
  )
  OR EXISTS (
    SELECT 1
    FROM public.sub_accounts sa
    JOIN public.agencies ag ON ag.id = sa.agency_id
    WHERE sa.id = _sub_account_id
      AND ag.owner_user_id = _user_id
      AND ag.status = 'active'
      AND ag.deleted_at IS NULL
      AND sa.status <> 'soft_deleted'
      AND sa.deleted_at IS NULL
  );
$$;

-- 4. Lock down agencies, sub_accounts, sub_account_members, profiles, user_roles, call_scripts, app_settings, audit tables, retry_jobs

-- agencies: Super Admins can manage all; active owners can manage their own; active members can read active parent agency
DROP POLICY IF EXISTS "Super Admin manage all agencies" ON public.agencies;
CREATE POLICY "Super Admin manage all agencies" ON public.agencies
  FOR ALL TO authenticated
  USING (public.is_super_admin(auth.uid()))
  WITH CHECK (public.is_super_admin(auth.uid()));

DROP POLICY IF EXISTS "Owner can manage own agency" ON public.agencies;
CREATE POLICY "Owner can manage own agency" ON public.agencies
  FOR ALL TO authenticated
  USING (owner_user_id = auth.uid() AND status = 'active' AND deleted_at IS NULL)
  WITH CHECK (owner_user_id = auth.uid() AND status = 'active' AND deleted_at IS NULL);

DROP POLICY IF EXISTS "Owner can view own agency status" ON public.agencies;
CREATE POLICY "Owner can view own agency status" ON public.agencies
  FOR SELECT TO authenticated
  USING (owner_user_id = auth.uid());

-- Allow unauthenticated subdomain/custom-domain tenant lookup only via Edge Function or active lookup;
-- keep member read so suspended operators can detect agency status and be locked out cleanly.
DROP POLICY IF EXISTS "Members can view agency" ON public.agencies;
CREATE POLICY "Members can view agency" ON public.agencies
  FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.sub_accounts sa
    JOIN public.sub_account_members sam ON sam.sub_account_id = sa.id
    WHERE sa.agency_id = agencies.id AND sam.user_id = auth.uid()
  ));

-- sub_accounts
DROP POLICY IF EXISTS "Super Admin manage all sub_accounts" ON public.sub_accounts;
CREATE POLICY "Super Admin manage all sub_accounts" ON public.sub_accounts
  FOR ALL TO authenticated
  USING (public.is_super_admin(auth.uid()))
  WITH CHECK (public.is_super_admin(auth.uid()));

DROP POLICY IF EXISTS "Agency owner manages sub-accounts" ON public.sub_accounts;
CREATE POLICY "Agency owner manages sub-accounts" ON public.sub_accounts
  FOR ALL TO authenticated
  USING (public.is_agency_owner(auth.uid(), agency_id) AND public.is_agency_active(agency_id))
  WITH CHECK (public.is_agency_owner(auth.uid(), agency_id) AND public.is_agency_active(agency_id));

DROP POLICY IF EXISTS "Members can view their sub-account" ON public.sub_accounts;
CREATE POLICY "Members can view their sub-account" ON public.sub_accounts
  FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.sub_account_members sam
    WHERE sam.sub_account_id = sub_accounts.id AND sam.user_id = auth.uid()
  ));

-- sub_account_members
DROP POLICY IF EXISTS "Agency owner manages members" ON public.sub_account_members;
CREATE POLICY "Agency owner manages members" ON public.sub_account_members
  FOR ALL TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.sub_accounts sa
    WHERE sa.id = sub_account_members.sub_account_id
      AND public.is_agency_owner(auth.uid(), sa.agency_id)
      AND public.is_agency_active(sa.agency_id)
  ))
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.sub_accounts sa
    WHERE sa.id = sub_account_members.sub_account_id
      AND public.is_agency_owner(auth.uid(), sa.agency_id)
      AND public.is_agency_active(sa.agency_id)
  ));

-- profiles: Super Admin + Agency Owners (for their agency members) + self
DROP POLICY IF EXISTS "Admins can view all profiles" ON public.profiles;
CREATE POLICY "Admins can view all profiles" ON public.profiles
  FOR SELECT TO authenticated
  USING (public.is_super_admin(auth.uid()));

DROP POLICY IF EXISTS "Agency owner view member profiles" ON public.profiles;
CREATE POLICY "Agency owner view member profiles" ON public.profiles
  FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1
    FROM public.sub_account_members sam
    JOIN public.sub_accounts sa ON sa.id = sam.sub_account_id
    JOIN public.agencies ag ON ag.id = sa.agency_id
    WHERE sam.user_id = profiles.id
      AND ag.owner_user_id = auth.uid()
  ));

-- user_roles: update admin check to include super_admin
DROP POLICY IF EXISTS "Admins can view all roles" ON public.user_roles;
CREATE POLICY "Admins can view all roles" ON public.user_roles
  FOR SELECT TO authenticated
  USING (public.is_super_admin(auth.uid()));

DROP POLICY IF EXISTS "Admins can insert roles" ON public.user_roles;
CREATE POLICY "Admins can insert roles" ON public.user_roles
  FOR INSERT TO authenticated
  WITH CHECK (public.is_super_admin(auth.uid()));

DROP POLICY IF EXISTS "Admins can delete roles" ON public.user_roles;
CREATE POLICY "Admins can delete roles" ON public.user_roles
  FOR DELETE TO authenticated
  USING (public.is_super_admin(auth.uid()));

-- call_scripts: include super_admin
DROP POLICY IF EXISTS "Admins can manage scripts" ON public.call_scripts;
CREATE POLICY "Admins can manage scripts" ON public.call_scripts
  FOR ALL TO authenticated
  USING (public.is_super_admin(auth.uid()))
  WITH CHECK (public.is_super_admin(auth.uid()));

-- app_settings: remove wide-open write access; only super_admin or active agency owners can write
DROP POLICY IF EXISTS "Allow authenticated users to insert app_settings" ON public.app_settings;
DROP POLICY IF EXISTS "Allow authenticated users to update app_settings" ON public.app_settings;
DROP POLICY IF EXISTS "Allow authenticated users to delete app_settings" ON public.app_settings;
DROP POLICY IF EXISTS "Admins can manage settings" ON public.app_settings;

CREATE POLICY "Super admins and agency owners can insert app_settings" ON public.app_settings
  FOR INSERT TO authenticated
  WITH CHECK (
    public.is_super_admin(auth.uid())
    OR EXISTS (SELECT 1 FROM public.agencies WHERE owner_user_id = auth.uid() AND status = 'active' AND deleted_at IS NULL)
  );

CREATE POLICY "Super admins and agency owners can update app_settings" ON public.app_settings
  FOR UPDATE TO authenticated
  USING (
    public.is_super_admin(auth.uid())
    OR EXISTS (SELECT 1 FROM public.agencies WHERE owner_user_id = auth.uid() AND status = 'active' AND deleted_at IS NULL)
  )
  WITH CHECK (
    public.is_super_admin(auth.uid())
    OR EXISTS (SELECT 1 FROM public.agencies WHERE owner_user_id = auth.uid() AND status = 'active' AND deleted_at IS NULL)
  );

CREATE POLICY "Super admins can delete app_settings" ON public.app_settings
  FOR DELETE TO authenticated
  USING (public.is_super_admin(auth.uid()));

-- audit_logs & admin_audit_trail
DROP POLICY IF EXISTS "Admins view all audit logs" ON public.audit_logs;
CREATE POLICY "Admins view all audit logs" ON public.audit_logs
  FOR SELECT TO authenticated
  USING (public.is_super_admin(auth.uid()));

DROP POLICY IF EXISTS "Agency owner insert audit trail" ON public.admin_audit_trail;
CREATE POLICY "Agency owner insert audit trail" ON public.admin_audit_trail
  FOR INSERT TO authenticated
  WITH CHECK (
    actor_id = auth.uid()
    AND (
      public.is_super_admin(auth.uid())
      OR (
        target_type = 'sub_account'
        AND EXISTS (
          SELECT 1 FROM public.sub_accounts sa
          JOIN public.agencies ag ON ag.id = sa.agency_id
          WHERE sa.id = admin_audit_trail.target_id
            AND ag.owner_user_id = auth.uid()
        )
      )
    )
  );

-- retry_jobs: restrict to service_role / super_admin
ALTER TABLE public.retry_jobs ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Super admin manage retry_jobs" ON public.retry_jobs;
CREATE POLICY "Super admin manage retry_jobs" ON public.retry_jobs
  FOR ALL TO authenticated
  USING (public.is_super_admin(auth.uid()))
  WITH CHECK (public.is_super_admin(auth.uid()));

-- team_invitations: agency owners & super admins can manage their scoped invites
DROP POLICY IF EXISTS "Admins can manage invitations" ON public.team_invitations;
CREATE POLICY "Admins can manage invitations" ON public.team_invitations
  FOR ALL TO authenticated
  USING (public.is_super_admin(auth.uid()))
  WITH CHECK (public.is_super_admin(auth.uid()));

DROP POLICY IF EXISTS "Agency owner manage own agency invitations" ON public.team_invitations;
CREATE POLICY "Agency owner manage own agency invitations" ON public.team_invitations
  FOR ALL TO authenticated
  USING (agency_id IS NOT NULL AND public.is_agency_owner(auth.uid(), agency_id) AND public.is_agency_active(agency_id))
  WITH CHECK (agency_id IS NOT NULL AND public.is_agency_owner(auth.uid(), agency_id) AND public.is_agency_active(agency_id));

-- 5. Strip ALL legacy permissive policies on tenant-scoped tables and enforce strict row-level isolation

-- leads
DROP POLICY IF EXISTS "Users can view own leads" ON public.leads;
DROP POLICY IF EXISTS "Users can create own leads" ON public.leads;
DROP POLICY IF EXISTS "Users can update own leads" ON public.leads;
DROP POLICY IF EXISTS "Users can delete own leads" ON public.leads;
DROP POLICY IF EXISTS "Admins can view all leads" ON public.leads;
DROP POLICY IF EXISTS "Users can view leads assigned to them" ON public.leads;
DROP POLICY IF EXISTS "Leads isolation policy for select" ON public.leads;
DROP POLICY IF EXISTS "Leads isolation policy for insert" ON public.leads;
DROP POLICY IF EXISTS "Leads isolation policy for update" ON public.leads;
DROP POLICY IF EXISTS "Leads isolation policy for delete" ON public.leads;

CREATE POLICY "Leads strict tenant select" ON public.leads FOR SELECT TO authenticated USING (
  (sub_account_id IS NULL AND user_id = auth.uid() AND NOT public.is_user_tenant_blocked(auth.uid()))
  OR (sub_account_id IS NOT NULL AND public.is_sub_account_member(auth.uid(), sub_account_id))
);
CREATE POLICY "Leads strict tenant insert" ON public.leads FOR INSERT TO authenticated WITH CHECK (
  (sub_account_id IS NULL AND user_id = auth.uid() AND NOT public.is_user_tenant_blocked(auth.uid()))
  OR (sub_account_id IS NOT NULL AND public.is_sub_account_member(auth.uid(), sub_account_id))
);
CREATE POLICY "Leads strict tenant update" ON public.leads FOR UPDATE TO authenticated USING (
  (sub_account_id IS NULL AND user_id = auth.uid() AND NOT public.is_user_tenant_blocked(auth.uid()))
  OR (sub_account_id IS NOT NULL AND public.is_sub_account_member(auth.uid(), sub_account_id))
);
CREATE POLICY "Leads strict tenant delete" ON public.leads FOR DELETE TO authenticated USING (
  (sub_account_id IS NULL AND user_id = auth.uid() AND NOT public.is_user_tenant_blocked(auth.uid()))
  OR (sub_account_id IS NOT NULL AND public.is_sub_account_member(auth.uid(), sub_account_id))
);

-- calls
DROP POLICY IF EXISTS "Admins can view all calls" ON public.calls;
DROP POLICY IF EXISTS "Admins can update all calls" ON public.calls;
DROP POLICY IF EXISTS "Users can view own calls" ON public.calls;
DROP POLICY IF EXISTS "Users can create calls for own leads" ON public.calls;
DROP POLICY IF EXISTS "Users can update own calls" ON public.calls;
DROP POLICY IF EXISTS "Users can delete own calls" ON public.calls;
DROP POLICY IF EXISTS "Calls isolation policy for select" ON public.calls;
DROP POLICY IF EXISTS "Calls isolation policy for insert" ON public.calls;
DROP POLICY IF EXISTS "Calls isolation policy for update" ON public.calls;
DROP POLICY IF EXISTS "Calls isolation policy for delete" ON public.calls;

CREATE POLICY "Calls strict tenant select" ON public.calls FOR SELECT TO authenticated USING (
  (sub_account_id IS NULL AND public.is_lead_owner(lead_id) AND NOT public.is_user_tenant_blocked(auth.uid()))
  OR (sub_account_id IS NOT NULL AND public.is_sub_account_member(auth.uid(), sub_account_id))
);
CREATE POLICY "Calls strict tenant insert" ON public.calls FOR INSERT TO authenticated WITH CHECK (
  (sub_account_id IS NULL AND public.is_lead_owner(lead_id) AND NOT public.is_user_tenant_blocked(auth.uid()))
  OR (sub_account_id IS NOT NULL AND public.is_sub_account_member(auth.uid(), sub_account_id))
);
CREATE POLICY "Calls strict tenant update" ON public.calls FOR UPDATE TO authenticated USING (
  (sub_account_id IS NULL AND public.is_lead_owner(lead_id) AND NOT public.is_user_tenant_blocked(auth.uid()))
  OR (sub_account_id IS NOT NULL AND public.is_sub_account_member(auth.uid(), sub_account_id))
);
CREATE POLICY "Calls strict tenant delete" ON public.calls FOR DELETE TO authenticated USING (
  (sub_account_id IS NULL AND public.is_lead_owner(lead_id) AND NOT public.is_user_tenant_blocked(auth.uid()))
  OR (sub_account_id IS NOT NULL AND public.is_sub_account_member(auth.uid(), sub_account_id))
);

-- campaigns
DROP POLICY IF EXISTS "Users manage own campaigns" ON public.campaigns;
DROP POLICY IF EXISTS "Admins view all campaigns" ON public.campaigns;
DROP POLICY IF EXISTS "Campaigns isolation policy for select" ON public.campaigns;
DROP POLICY IF EXISTS "Campaigns isolation policy for insert" ON public.campaigns;
DROP POLICY IF EXISTS "Campaigns isolation policy for update" ON public.campaigns;
DROP POLICY IF EXISTS "Campaigns isolation policy for delete" ON public.campaigns;

CREATE POLICY "Campaigns strict tenant select" ON public.campaigns FOR SELECT TO authenticated USING (
  (sub_account_id IS NULL AND user_id = auth.uid() AND NOT public.is_user_tenant_blocked(auth.uid()))
  OR (sub_account_id IS NOT NULL AND public.is_sub_account_member(auth.uid(), sub_account_id))
);
CREATE POLICY "Campaigns strict tenant insert" ON public.campaigns FOR INSERT TO authenticated WITH CHECK (
  (sub_account_id IS NULL AND user_id = auth.uid() AND NOT public.is_user_tenant_blocked(auth.uid()))
  OR (sub_account_id IS NOT NULL AND public.is_sub_account_member(auth.uid(), sub_account_id))
);
CREATE POLICY "Campaigns strict tenant update" ON public.campaigns FOR UPDATE TO authenticated USING (
  (sub_account_id IS NULL AND user_id = auth.uid() AND NOT public.is_user_tenant_blocked(auth.uid()))
  OR (sub_account_id IS NOT NULL AND public.is_sub_account_member(auth.uid(), sub_account_id))
);
CREATE POLICY "Campaigns strict tenant delete" ON public.campaigns FOR DELETE TO authenticated USING (
  (sub_account_id IS NULL AND user_id = auth.uid() AND NOT public.is_user_tenant_blocked(auth.uid()))
  OR (sub_account_id IS NOT NULL AND public.is_sub_account_member(auth.uid(), sub_account_id))
);

-- campaign_leads
DROP POLICY IF EXISTS "Users manage own campaign leads" ON public.campaign_leads;
DROP POLICY IF EXISTS "Campaign_leads isolation policy for select" ON public.campaign_leads;
DROP POLICY IF EXISTS "Campaign_leads isolation policy for insert" ON public.campaign_leads;
DROP POLICY IF EXISTS "Campaign_leads isolation policy for update" ON public.campaign_leads;
DROP POLICY IF EXISTS "Campaign_leads isolation policy for delete" ON public.campaign_leads;

CREATE POLICY "Campaign leads strict tenant all" ON public.campaign_leads FOR ALL TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.campaigns c WHERE c.id = campaign_leads.campaign_id AND (
      (c.sub_account_id IS NULL AND c.user_id = auth.uid() AND NOT public.is_user_tenant_blocked(auth.uid()))
      OR (c.sub_account_id IS NOT NULL AND public.is_sub_account_member(auth.uid(), c.sub_account_id))
    )
  ))
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.campaigns c WHERE c.id = campaign_leads.campaign_id AND (
      (c.sub_account_id IS NULL AND c.user_id = auth.uid() AND NOT public.is_user_tenant_blocked(auth.uid()))
      OR (c.sub_account_id IS NOT NULL AND public.is_sub_account_member(auth.uid(), c.sub_account_id))
    )
  ));

-- Remaining 9 sub-account-scoped tables (replace sub_account_id IS NULL OR ... leak!)
DO $$
DECLARE
  rec record;
  specs jsonb := '[
    {"tbl":"contact_lists","legacy":["Users manage own lists","sub_account_members_contact_lists_select","sub_account_members_contact_lists_insert","sub_account_members_contact_lists_update","sub_account_members_contact_lists_delete"]},
    {"tbl":"workflows","legacy":["Users manage own workflows","sub_account_members_workflows_select","sub_account_members_workflows_insert","sub_account_members_workflows_update","sub_account_members_workflows_delete"]},
    {"tbl":"triggers","legacy":["Users manage own triggers","sub_account_members_triggers_select","sub_account_members_triggers_insert","sub_account_members_triggers_update","sub_account_members_triggers_delete"]},
    {"tbl":"sms_messages","legacy":["Users manage own SMS","sub_account_members_sms_messages_select","sub_account_members_sms_messages_insert","sub_account_members_sms_messages_update","sub_account_members_sms_messages_delete"]},
    {"tbl":"email_templates","legacy":["Users manage own email templates","sub_account_members_email_templates_select","sub_account_members_email_templates_insert","sub_account_members_email_templates_update","sub_account_members_email_templates_delete"]},
    {"tbl":"calendar_events","legacy":["Users manage own events","sub_account_members_calendar_events_select","sub_account_members_calendar_events_insert","sub_account_members_calendar_events_update","sub_account_members_calendar_events_delete"]},
    {"tbl":"tags","legacy":["Users manage own tags","sub_account_members_tags_select","sub_account_members_tags_insert","sub_account_members_tags_update","sub_account_members_tags_delete"]},
    {"tbl":"dnc_numbers","legacy":["Users manage own DNC","Admins view all DNC","sub_account_members_dnc_numbers_select","sub_account_members_dnc_numbers_insert","sub_account_members_dnc_numbers_update","sub_account_members_dnc_numbers_delete"]},
    {"tbl":"voicemail_templates","legacy":["Users manage own voicemails","sub_account_members_voicemail_select","sub_account_members_voicemail_insert","sub_account_members_voicemail_update","sub_account_members_voicemail_delete"]}
  ]'::jsonb;
  pol text;
BEGIN
  FOR rec IN SELECT * FROM jsonb_to_recordset(specs) AS x(tbl text, legacy jsonb) LOOP
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = rec.tbl) THEN
      FOR pol IN SELECT jsonb_array_elements_text(rec.legacy) LOOP
        EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', pol, rec.tbl);
      END LOOP;

      EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', rec.tbl || '_strict_tenant_all', rec.tbl);
      EXECUTE format(
        'CREATE POLICY %I ON public.%I FOR ALL TO authenticated
         USING ((sub_account_id IS NULL AND user_id = auth.uid() AND NOT public.is_user_tenant_blocked(auth.uid()))
                OR (sub_account_id IS NOT NULL AND public.is_sub_account_member(auth.uid(), sub_account_id)))
         WITH CHECK ((sub_account_id IS NULL AND user_id = auth.uid() AND NOT public.is_user_tenant_blocked(auth.uid()))
                     OR (sub_account_id IS NOT NULL AND public.is_sub_account_member(auth.uid(), sub_account_id)))',
        rec.tbl || '_strict_tenant_all', rec.tbl
      );
    END IF;
  END LOOP;
END;
$$;

-- list_members & lead_tags follow parent ownership / sub_account membership
DROP POLICY IF EXISTS "Users manage own list members" ON public.list_members;
CREATE POLICY "List members strict tenant all" ON public.list_members FOR ALL TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.contact_lists cl WHERE cl.id = list_members.list_id AND (
      (cl.sub_account_id IS NULL AND cl.user_id = auth.uid() AND NOT public.is_user_tenant_blocked(auth.uid()))
      OR (cl.sub_account_id IS NOT NULL AND public.is_sub_account_member(auth.uid(), cl.sub_account_id))
    )
  ))
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.contact_lists cl WHERE cl.id = list_members.list_id AND (
      (cl.sub_account_id IS NULL AND cl.user_id = auth.uid() AND NOT public.is_user_tenant_blocked(auth.uid()))
      OR (cl.sub_account_id IS NOT NULL AND public.is_sub_account_member(auth.uid(), cl.sub_account_id))
    )
  ));

DROP POLICY IF EXISTS "Users manage own lead tags" ON public.lead_tags;
CREATE POLICY "Lead tags strict tenant all" ON public.lead_tags FOR ALL TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.leads l WHERE l.id = lead_tags.lead_id AND (
      (l.sub_account_id IS NULL AND l.user_id = auth.uid() AND NOT public.is_user_tenant_blocked(auth.uid()))
      OR (l.sub_account_id IS NOT NULL AND public.is_sub_account_member(auth.uid(), l.sub_account_id))
    )
  ))
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.leads l WHERE l.id = lead_tags.lead_id AND (
      (l.sub_account_id IS NULL AND l.user_id = auth.uid() AND NOT public.is_user_tenant_blocked(auth.uid()))
      OR (l.sub_account_id IS NOT NULL AND public.is_sub_account_member(auth.uid(), l.sub_account_id))
    )
  ));

-- 6. Harden Retell API key encryption / decryption RPCs
CREATE OR REPLACE FUNCTION public.encrypt_agency_retell_key(
  agency_uuid uuid,
  raw_key text,
  secret_phrase text DEFAULT NULL
)
RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_phrase text;
BEGIN
  IF auth.uid() IS NOT NULL
     AND NOT public.is_super_admin(auth.uid())
     AND NOT public.is_agency_owner(auth.uid(), agency_uuid) THEN
    RAISE EXCEPTION 'Unauthorized: only super admins or the agency owner can set the Retell API key';
  END IF;

  v_phrase := COALESCE(NULLIF(TRIM(secret_phrase), ''), agency_uuid::text);

  UPDATE public.agencies
  SET retell_api_key_encrypted = pgp_sym_encrypt(raw_key, v_phrase)::text
  WHERE id = agency_uuid;

  RETURN FOUND;
END;
$$;

CREATE OR REPLACE FUNCTION public.decrypt_agency_retell_key(
  agency_uuid uuid,
  secret_phrase text DEFAULT NULL
)
RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  enc_text text;
  v_phrase text;
BEGIN
  SELECT retell_api_key_encrypted INTO enc_text
  FROM public.agencies
  WHERE id = agency_uuid;

  IF enc_text IS NULL THEN
    RETURN NULL;
  END IF;

  v_phrase := COALESCE(NULLIF(TRIM(secret_phrase), ''), agency_uuid::text);
  RETURN pgp_sym_decrypt(enc_text::bytea, v_phrase);
EXCEPTION WHEN OTHERS THEN
  RETURN NULL;
END;
$$;

REVOKE ALL ON FUNCTION public.decrypt_agency_retell_key(uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.decrypt_agency_retell_key(uuid, text) TO service_role;

-- 7. Harden Single-Use Hashed Invitations RPCs (authorization, email binding, agency owner transfer)
CREATE OR REPLACE FUNCTION public.create_secure_invitation(
  p_email text,
  p_role text,
  p_agency_id uuid,
  p_sub_account_id uuid,
  p_token_hash text,
  p_inviter_id uuid
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_invite_id uuid;
  v_sub_agency_id uuid;
  v_recent_count integer;
BEGIN
  -- Verify caller matches p_inviter_id when invoked via user context
  IF auth.uid() IS NOT NULL AND auth.uid() <> p_inviter_id THEN
    RAISE EXCEPTION 'Unauthorized: caller mismatch';
  END IF;

  -- Verify role permissions
  IF p_role IN ('admin', 'super_admin', 'agency_owner') THEN
    IF NOT public.is_super_admin(p_inviter_id) THEN
      RAISE EXCEPTION 'Unauthorized: only Super Admins can invite %', p_role;
    END IF;
  ELSIF p_role IN ('operator', 'user', 'moderator') THEN
    IF NOT public.is_super_admin(p_inviter_id) THEN
      IF p_agency_id IS NULL OR NOT public.is_agency_owner(p_inviter_id, p_agency_id) THEN
        RAISE EXCEPTION 'Unauthorized: only agency owners can invite operators to this agency';
      END IF;
    END IF;
  ELSE
    RAISE EXCEPTION 'Invalid invitation role: %', p_role;
  END IF;

  -- Scope consistency check: sub_account_id must belong to p_agency_id
  IF p_sub_account_id IS NOT NULL THEN
    SELECT agency_id INTO v_sub_agency_id FROM public.sub_accounts WHERE id = p_sub_account_id;
    IF v_sub_agency_id IS NULL OR (p_agency_id IS NOT NULL AND v_sub_agency_id <> p_agency_id) THEN
      RAISE EXCEPTION 'Invalid sub_account_id for target agency';
    END IF;
  END IF;

  -- Per-agency invitation rate limit (max 50 invites/hour)
  IF p_agency_id IS NOT NULL THEN
    SELECT count(*) INTO v_recent_count
    FROM public.team_invitations
    WHERE agency_id = p_agency_id
      AND created_at > now() - interval '1 hour';
    IF v_recent_count >= 50 THEN
      RAISE EXCEPTION 'Rate limit exceeded for agency invitations';
    END IF;
  END IF;

  INSERT INTO public.team_invitations (
    email,
    role,
    agency_id,
    sub_account_id,
    token_hash,
    invited_by,
    status,
    expires_at,
    created_at
  ) VALUES (
    LOWER(TRIM(p_email)),
    p_role,
    COALESCE(p_agency_id, v_sub_agency_id),
    p_sub_account_id,
    p_token_hash,
    p_inviter_id,
    'pending',
    now() + interval '72 hours',
    now()
  )
  RETURNING id INTO v_invite_id;

  INSERT INTO public.admin_audit_trail (
    actor_id,
    actor_role,
    target_id,
    target_type,
    action,
    reason,
    metadata
  ) VALUES (
    p_inviter_id,
    CASE WHEN public.is_super_admin(p_inviter_id) THEN 'super_admin' ELSE 'agency_owner' END,
    v_invite_id,
    'invitation',
    'restore',
    'Issued single-use hashed invite link (72h expiration)',
    jsonb_build_object(
      'invited_email', LOWER(TRIM(p_email)),
      'role', p_role,
      'agency_id', COALESCE(p_agency_id, v_sub_agency_id),
      'sub_account_id', p_sub_account_id
    )
  );

  RETURN v_invite_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.redeem_secure_invitation(
  p_token_hash text,
  p_user_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_invite record;
  v_user_email text;
  v_agency_status text;
  v_sub_status text;
BEGIN
  -- Require authenticated caller matching p_user_id (or service_role)
  IF auth.uid() IS NULL OR auth.uid() <> p_user_id THEN
    RETURN jsonb_build_object('success', false, 'error', 'UNAUTHORIZED', 'message', 'Authentication required to redeem invitation.');
  END IF;

  SELECT LOWER(email) INTO v_user_email FROM auth.users WHERE id = p_user_id;
  IF v_user_email IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'USER_NOT_FOUND', 'message', 'User account not found.');
  END IF;

  SELECT * INTO v_invite
  FROM public.team_invitations
  WHERE token_hash = p_token_hash
  FOR UPDATE;

  IF v_invite.id IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'INVALID_INVITE', 'message', 'Invitation link is invalid or does not exist.');
  END IF;

  IF LOWER(TRIM(v_invite.email)) <> v_user_email THEN
    RETURN jsonb_build_object('success', false, 'error', 'EMAIL_MISMATCH', 'message', 'Please sign in or sign up with the exact email address that received this invitation.');
  END IF;

  IF v_invite.status = 'used' THEN
    RETURN jsonb_build_object('success', false, 'error', 'ALREADY_USED', 'message', 'This invitation link has already been used.');
  ELSIF v_invite.status = 'revoked' THEN
    RETURN jsonb_build_object('success', false, 'error', 'REVOKED', 'message', 'This invitation has been revoked by an administrator.');
  ELSIF v_invite.status <> 'pending' THEN
    RETURN jsonb_build_object('success', false, 'error', 'INVALID_STATUS', 'message', 'Invitation is no longer active.');
  END IF;

  IF v_invite.expires_at < now() THEN
    UPDATE public.team_invitations SET status = 'expired' WHERE id = v_invite.id;
    RETURN jsonb_build_object('success', false, 'error', 'EXPIRED', 'message', 'This invitation link has expired (72 hour limit). Please request a new invite.');
  END IF;

  IF v_invite.agency_id IS NOT NULL THEN
    SELECT status INTO v_agency_status FROM public.agencies WHERE id = v_invite.agency_id AND deleted_at IS NULL;
    IF v_agency_status IS DISTINCT FROM 'active' THEN
      RETURN jsonb_build_object('success', false, 'error', 'TENANT_INACTIVE', 'message', 'The invited agency is suspended or inactive.');
    END IF;
  END IF;

  IF v_invite.sub_account_id IS NOT NULL THEN
    SELECT status INTO v_sub_status FROM public.sub_accounts WHERE id = v_invite.sub_account_id AND deleted_at IS NULL;
    IF v_sub_status IS DISTINCT FROM 'active' THEN
      RETURN jsonb_build_object('success', false, 'error', 'SUB_ACCOUNT_INACTIVE', 'message', 'The invited sub-account is suspended or inactive.');
    END IF;
  END IF;

  -- Mark invitation as USED immediately (atomic single-use)
  UPDATE public.team_invitations
  SET status = 'used'
  WHERE id = v_invite.id;

  -- Assign agency owner when redeeming an agency_owner invite
  IF v_invite.role = 'agency_owner' AND v_invite.agency_id IS NOT NULL THEN
    UPDATE public.agencies
    SET owner_user_id = p_user_id
    WHERE id = v_invite.agency_id;
  END IF;

  -- Grant sub-account membership if sub_account_id is attached
  IF v_invite.sub_account_id IS NOT NULL THEN
    INSERT INTO public.sub_account_members (sub_account_id, user_id, role)
    VALUES (v_invite.sub_account_id, p_user_id, v_invite.role)
    ON CONFLICT (sub_account_id, user_id) DO UPDATE SET role = EXCLUDED.role;
  END IF;

  -- Grant role in user_roles
  IF v_invite.role IS NOT NULL THEN
    INSERT INTO public.user_roles (user_id, role)
    VALUES (p_user_id, v_invite.role::public.app_role)
    ON CONFLICT (user_id, role) DO NOTHING;
  END IF;

  INSERT INTO public.admin_audit_trail (
    actor_id,
    actor_role,
    target_id,
    target_type,
    action,
    reason,
    metadata
  ) VALUES (
    p_user_id,
    v_invite.role,
    v_invite.id,
    'invitation',
    'reassign_data',
    'Single-use invitation token successfully redeemed',
    jsonb_build_object(
      'agency_id', v_invite.agency_id,
      'sub_account_id', v_invite.sub_account_id,
      'role', v_invite.role
    )
  );

  RETURN jsonb_build_object(
    'success', true,
    'agency_id', v_invite.agency_id,
    'sub_account_id', v_invite.sub_account_id,
    'role', v_invite.role,
    'email', v_invite.email
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.revoke_secure_invitation(
  p_invite_id uuid,
  p_revoker_id uuid
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_agency_id uuid;
BEGIN
  IF auth.uid() IS NOT NULL AND auth.uid() <> p_revoker_id THEN
    RAISE EXCEPTION 'Unauthorized: caller mismatch';
  END IF;

  SELECT agency_id INTO v_agency_id FROM public.team_invitations WHERE id = p_invite_id;

  IF NOT public.is_super_admin(p_revoker_id) THEN
    IF v_agency_id IS NULL OR NOT public.is_agency_owner(p_revoker_id, v_agency_id) THEN
      RAISE EXCEPTION 'Unauthorized: only super admins or the owning agency can revoke this invitation';
    END IF;
  END IF;

  UPDATE public.team_invitations
  SET status = 'revoked'
  WHERE id = p_invite_id AND status = 'pending';

  IF FOUND THEN
    INSERT INTO public.admin_audit_trail (
      actor_id,
      actor_role,
      target_id,
      target_type,
      action,
      reason,
      metadata
    ) VALUES (
      p_revoker_id,
      CASE WHEN public.is_super_admin(p_revoker_id) THEN 'super_admin' ELSE 'agency_owner' END,
      p_invite_id,
      'invitation',
      'soft_delete',
      'Pending invitation revoked',
      jsonb_build_object('invite_id', p_invite_id, 'agency_id', v_agency_id)
    );
    RETURN true;
  END IF;

  RETURN false;
END;
$$;

REVOKE ALL ON FUNCTION public.create_secure_invitation(text, text, uuid, uuid, text, uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.redeem_secure_invitation(text, uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.revoke_secure_invitation(uuid, uuid) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.create_secure_invitation(text, text, uuid, uuid, text, uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.redeem_secure_invitation(text, uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.revoke_secure_invitation(uuid, uuid) TO authenticated, service_role;

-- 8. Cascade agency soft-delete / restore to child sub-accounts
CREATE OR REPLACE FUNCTION public.cascade_agency_soft_delete()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.status = 'soft_deleted' AND OLD.status IS DISTINCT FROM 'soft_deleted' THEN
    UPDATE public.sub_accounts
    SET status = 'soft_deleted',
        deleted_at = COALESCE(NEW.deleted_at, now())
    WHERE agency_id = NEW.id
      AND status <> 'soft_deleted';
  ELSIF NEW.status = 'active' AND OLD.status = 'soft_deleted' THEN
    UPDATE public.sub_accounts
    SET status = 'active',
        deleted_at = NULL
    WHERE agency_id = NEW.id
      AND status = 'soft_deleted'
      AND (deleted_at IS NULL OR deleted_at = OLD.deleted_at);
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_cascade_agency_soft_delete ON public.agencies;
CREATE TRIGGER trg_cascade_agency_soft_delete
  AFTER UPDATE OF status ON public.agencies
  FOR EACH ROW
  EXECUTE FUNCTION public.cascade_agency_soft_delete();

-- 9. 30-day Soft-Delete Retention Hard Purge Job
CREATE OR REPLACE FUNCTION public.purge_expired_soft_deleted_tenants()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_purged integer := 0;
  v_ag record;
  v_sa record;
BEGIN
  -- 1. Hard-delete expired sub-accounts (only those not waiting under an active agency cascade, or purge both)
  FOR v_sa IN
    SELECT id, agency_id, name
    FROM public.sub_accounts
    WHERE status = 'soft_deleted'
      AND deleted_at IS NOT NULL
      AND deleted_at < now() - interval '30 days'
  LOOP
    INSERT INTO public.admin_audit_trail (actor_id, actor_role, target_id, target_type, action, reason, metadata)
    VALUES (
      '00000000-0000-0000-0000-000000000000'::uuid,
      'system',
      v_sa.id,
      'sub_account',
      'hard_delete',
      '30-day soft-delete retention window expired',
      jsonb_build_object('name', v_sa.name, 'agency_id', v_sa.agency_id)
    );
    DELETE FROM public.sub_accounts WHERE id = v_sa.id;
    v_purged := v_purged + 1;
  END LOOP;

  -- 2. Hard-delete expired agencies (cascades to any remaining sub-accounts/agency data)
  FOR v_ag IN
    SELECT id, name
    FROM public.agencies
    WHERE status = 'soft_deleted'
      AND deleted_at IS NOT NULL
      AND deleted_at < now() - interval '30 days'
  LOOP
    INSERT INTO public.admin_audit_trail (actor_id, actor_role, target_id, target_type, action, reason, metadata)
    VALUES (
      '00000000-0000-0000-0000-000000000000'::uuid,
      'system',
      v_ag.id,
      'agency',
      'hard_delete',
      '30-day soft-delete retention window expired',
      jsonb_build_object('name', v_ag.name)
    );
    DELETE FROM public.agencies WHERE id = v_ag.id;
    v_purged := v_purged + 1;
  END LOOP;

  RETURN v_purged;
END;
$$;

REVOKE ALL ON FUNCTION public.purge_expired_soft_deleted_tenants() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.purge_expired_soft_deleted_tenants() TO service_role;

DO $do$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_cron') THEN
    BEGIN
      PERFORM cron.unschedule('purge-expired-tenants');
    EXCEPTION WHEN OTHERS THEN NULL;
    END;
    PERFORM cron.schedule(
      'purge-expired-tenants',
      '0 3 * * *',
      $$SELECT public.purge_expired_soft_deleted_tenants();$$
    );
  END IF;
EXCEPTION WHEN OTHERS THEN
  RAISE NOTICE 'pg_cron purge schedule skipped: %', SQLERRM;
END;
$do$;

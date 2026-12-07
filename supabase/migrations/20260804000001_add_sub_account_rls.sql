-- ⚠️  WARNING: Test in staging before applying to production.
-- PREREQUISITE: This migration assumes `is_sub_account_member(_user_id uuid, _sub_account_id uuid)`
-- is a Postgres function already defined in your DB (check migration 20260304014755_...).
-- The function signature is: is_sub_account_member(_user_id uuid, _sub_account_id uuid)
-- Arguments must be passed as: is_sub_account_member(auth.uid(), sub_account_id)
--
-- NOTE: Edge Functions using SUPABASE_SERVICE_ROLE_KEY bypass RLS by design.
-- All user-facing client queries will be automatically scoped by these policies.

-- Enable RLS on all relevant tables
ALTER TABLE leads ENABLE ROW LEVEL SECURITY;
ALTER TABLE campaigns ENABLE ROW LEVEL SECURITY;
ALTER TABLE calls ENABLE ROW LEVEL SECURITY;
ALTER TABLE campaign_leads ENABLE ROW LEVEL SECURITY;

-- ─── Leads RLS Policies ───
DO $$ BEGIN
  CREATE POLICY "Leads isolation policy for select" ON leads FOR SELECT USING (
    (sub_account_id IS NULL AND user_id = auth.uid()) OR
    (sub_account_id IS NOT NULL AND is_sub_account_member(auth.uid(), sub_account_id))
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE POLICY "Leads isolation policy for insert" ON leads FOR INSERT WITH CHECK (
    (sub_account_id IS NULL AND user_id = auth.uid()) OR
    (sub_account_id IS NOT NULL AND is_sub_account_member(auth.uid(), sub_account_id))
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE POLICY "Leads isolation policy for update" ON leads FOR UPDATE USING (
    (sub_account_id IS NULL AND user_id = auth.uid()) OR
    (sub_account_id IS NOT NULL AND is_sub_account_member(auth.uid(), sub_account_id))
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE POLICY "Leads isolation policy for delete" ON leads FOR DELETE USING (
    (sub_account_id IS NULL AND user_id = auth.uid()) OR
    (sub_account_id IS NOT NULL AND is_sub_account_member(auth.uid(), sub_account_id))
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;


-- ─── Campaigns RLS Policies ───
DO $$ BEGIN
  CREATE POLICY "Campaigns isolation policy for select" ON campaigns FOR SELECT USING (
    (sub_account_id IS NULL AND user_id = auth.uid()) OR
    (sub_account_id IS NOT NULL AND is_sub_account_member(auth.uid(), sub_account_id))
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE POLICY "Campaigns isolation policy for insert" ON campaigns FOR INSERT WITH CHECK (
    (sub_account_id IS NULL AND user_id = auth.uid()) OR
    (sub_account_id IS NOT NULL AND is_sub_account_member(auth.uid(), sub_account_id))
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE POLICY "Campaigns isolation policy for update" ON campaigns FOR UPDATE USING (
    (sub_account_id IS NULL AND user_id = auth.uid()) OR
    (sub_account_id IS NOT NULL AND is_sub_account_member(auth.uid(), sub_account_id))
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE POLICY "Campaigns isolation policy for delete" ON campaigns FOR DELETE USING (
    (sub_account_id IS NULL AND user_id = auth.uid()) OR
    (sub_account_id IS NOT NULL AND is_sub_account_member(auth.uid(), sub_account_id))
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;


-- ─── Calls RLS Policies ───
DO $$ BEGIN
  CREATE POLICY "Calls isolation policy for select" ON calls FOR SELECT USING (
    (sub_account_id IS NULL AND EXISTS (SELECT 1 FROM leads WHERE leads.id = calls.lead_id AND leads.user_id = auth.uid())) OR
    (sub_account_id IS NOT NULL AND is_sub_account_member(auth.uid(), sub_account_id))
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE POLICY "Calls isolation policy for insert" ON calls FOR INSERT WITH CHECK (
    (sub_account_id IS NULL AND EXISTS (SELECT 1 FROM leads WHERE leads.id = calls.lead_id AND leads.user_id = auth.uid())) OR
    (sub_account_id IS NOT NULL AND is_sub_account_member(auth.uid(), sub_account_id))
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE POLICY "Calls isolation policy for update" ON calls FOR UPDATE USING (
    (sub_account_id IS NULL AND EXISTS (SELECT 1 FROM leads WHERE leads.id = calls.lead_id AND leads.user_id = auth.uid())) OR
    (sub_account_id IS NOT NULL AND is_sub_account_member(auth.uid(), sub_account_id))
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE POLICY "Calls isolation policy for delete" ON calls FOR DELETE USING (
    (sub_account_id IS NULL AND EXISTS (SELECT 1 FROM leads WHERE leads.id = calls.lead_id AND leads.user_id = auth.uid())) OR
    (sub_account_id IS NOT NULL AND is_sub_account_member(auth.uid(), sub_account_id))
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;


-- ─── Campaign Leads RLS Policies ───
DO $$ BEGIN
  CREATE POLICY "Campaign_leads isolation policy for select" ON campaign_leads FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM campaigns 
      WHERE campaigns.id = campaign_leads.campaign_id 
      AND (
        (campaigns.sub_account_id IS NULL AND campaigns.user_id = auth.uid()) OR
        (campaigns.sub_account_id IS NOT NULL AND is_sub_account_member(auth.uid(), campaigns.sub_account_id))
      )
    )
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE POLICY "Campaign_leads isolation policy for insert" ON campaign_leads FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM campaigns 
      WHERE campaigns.id = campaign_leads.campaign_id 
      AND (
        (campaigns.sub_account_id IS NULL AND campaigns.user_id = auth.uid()) OR
        (campaigns.sub_account_id IS NOT NULL AND is_sub_account_member(auth.uid(), campaigns.sub_account_id))
      )
    )
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE POLICY "Campaign_leads isolation policy for update" ON campaign_leads FOR UPDATE USING (
    EXISTS (
      SELECT 1 FROM campaigns 
      WHERE campaigns.id = campaign_leads.campaign_id 
      AND (
        (campaigns.sub_account_id IS NULL AND campaigns.user_id = auth.uid()) OR
        (campaigns.sub_account_id IS NOT NULL AND is_sub_account_member(auth.uid(), campaigns.sub_account_id))
      )
    )
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE POLICY "Campaign_leads isolation policy for delete" ON campaign_leads FOR DELETE USING (
    EXISTS (
      SELECT 1 FROM campaigns 
      WHERE campaigns.id = campaign_leads.campaign_id 
      AND (
        (campaigns.sub_account_id IS NULL AND campaigns.user_id = auth.uid()) OR
        (campaigns.sub_account_id IS NOT NULL AND is_sub_account_member(auth.uid(), campaigns.sub_account_id))
      )
    )
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

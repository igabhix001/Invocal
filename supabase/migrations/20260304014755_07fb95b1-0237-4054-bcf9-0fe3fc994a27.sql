
-- Agencies table
CREATE TABLE public.agencies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_user_id uuid NOT NULL,
  name text NOT NULL,
  logo_url text,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.agencies ENABLE ROW LEVEL SECURITY;

-- Sub-accounts table
CREATE TABLE public.sub_accounts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  agency_id uuid NOT NULL REFERENCES public.agencies(id) ON DELETE CASCADE,
  name text NOT NULL,
  status text NOT NULL DEFAULT 'active',
  settings jsonb DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.sub_accounts ENABLE ROW LEVEL SECURITY;

-- Sub-account members table
CREATE TABLE public.sub_account_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sub_account_id uuid NOT NULL REFERENCES public.sub_accounts(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  role text NOT NULL DEFAULT 'user',
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(sub_account_id, user_id)
);
ALTER TABLE public.sub_account_members ENABLE ROW LEVEL SECURITY;

-- Security definer functions
CREATE OR REPLACE FUNCTION public.is_sub_account_member(_user_id uuid, _sub_account_id uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.sub_account_members
    WHERE user_id = _user_id AND sub_account_id = _sub_account_id
  )
$$;

CREATE OR REPLACE FUNCTION public.is_agency_owner(_user_id uuid, _agency_id uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.agencies
    WHERE id = _agency_id AND owner_user_id = _user_id
  )
$$;

CREATE OR REPLACE FUNCTION public.get_user_sub_account_ids(_user_id uuid)
RETURNS SETOF uuid
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT sub_account_id FROM public.sub_account_members WHERE user_id = _user_id
$$;

-- RLS policies for agencies
CREATE POLICY "Owner can manage own agency" ON public.agencies FOR ALL
  USING (owner_user_id = auth.uid())
  WITH CHECK (owner_user_id = auth.uid());

CREATE POLICY "Members can view agency" ON public.agencies FOR SELECT
  USING (EXISTS (
    SELECT 1 FROM public.sub_accounts sa
    JOIN public.sub_account_members sam ON sam.sub_account_id = sa.id
    WHERE sa.agency_id = agencies.id AND sam.user_id = auth.uid()
  ));

-- RLS policies for sub_accounts
CREATE POLICY "Agency owner manages sub-accounts" ON public.sub_accounts FOR ALL
  USING (is_agency_owner(auth.uid(), agency_id))
  WITH CHECK (is_agency_owner(auth.uid(), agency_id));

CREATE POLICY "Members can view their sub-account" ON public.sub_accounts FOR SELECT
  USING (is_sub_account_member(auth.uid(), id));

-- RLS policies for sub_account_members
CREATE POLICY "Agency owner manages members" ON public.sub_account_members FOR ALL
  USING (EXISTS (
    SELECT 1 FROM public.sub_accounts sa
    WHERE sa.id = sub_account_members.sub_account_id
    AND is_agency_owner(auth.uid(), sa.agency_id)
  ))
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.sub_accounts sa
    WHERE sa.id = sub_account_members.sub_account_id
    AND is_agency_owner(auth.uid(), sa.agency_id)
  ));

CREATE POLICY "Users can view own membership" ON public.sub_account_members FOR SELECT
  USING (user_id = auth.uid());

-- Add sub_account_id to data tables
ALTER TABLE public.leads ADD COLUMN sub_account_id uuid REFERENCES public.sub_accounts(id) ON DELETE SET NULL;
ALTER TABLE public.calls ADD COLUMN sub_account_id uuid REFERENCES public.sub_accounts(id) ON DELETE SET NULL;
ALTER TABLE public.campaigns ADD COLUMN sub_account_id uuid REFERENCES public.sub_accounts(id) ON DELETE SET NULL;
ALTER TABLE public.contact_lists ADD COLUMN sub_account_id uuid REFERENCES public.sub_accounts(id) ON DELETE SET NULL;
ALTER TABLE public.calendar_events ADD COLUMN sub_account_id uuid REFERENCES public.sub_accounts(id) ON DELETE SET NULL;
ALTER TABLE public.tags ADD COLUMN sub_account_id uuid REFERENCES public.sub_accounts(id) ON DELETE SET NULL;
ALTER TABLE public.filter_presets ADD COLUMN sub_account_id uuid REFERENCES public.sub_accounts(id) ON DELETE SET NULL;
ALTER TABLE public.email_templates ADD COLUMN sub_account_id uuid REFERENCES public.sub_accounts(id) ON DELETE SET NULL;
ALTER TABLE public.voicemail_templates ADD COLUMN sub_account_id uuid REFERENCES public.sub_accounts(id) ON DELETE SET NULL;
ALTER TABLE public.workflows ADD COLUMN sub_account_id uuid REFERENCES public.sub_accounts(id) ON DELETE SET NULL;
ALTER TABLE public.triggers ADD COLUMN sub_account_id uuid REFERENCES public.sub_accounts(id) ON DELETE SET NULL;
ALTER TABLE public.dnc_numbers ADD COLUMN sub_account_id uuid REFERENCES public.sub_accounts(id) ON DELETE SET NULL;
ALTER TABLE public.sms_messages ADD COLUMN sub_account_id uuid REFERENCES public.sub_accounts(id) ON DELETE SET NULL;

-- Indexes
CREATE INDEX idx_leads_sub_account ON public.leads(sub_account_id);
CREATE INDEX idx_calls_sub_account ON public.calls(sub_account_id);
CREATE INDEX idx_campaigns_sub_account ON public.campaigns(sub_account_id);
CREATE INDEX idx_contact_lists_sub_account ON public.contact_lists(sub_account_id);
CREATE INDEX idx_calendar_events_sub_account ON public.calendar_events(sub_account_id);
CREATE INDEX idx_tags_sub_account ON public.tags(sub_account_id);
CREATE INDEX idx_email_templates_sub_account ON public.email_templates(sub_account_id);
CREATE INDEX idx_workflows_sub_account ON public.workflows(sub_account_id);
CREATE INDEX idx_triggers_sub_account ON public.triggers(sub_account_id);
CREATE INDEX idx_dnc_numbers_sub_account ON public.dnc_numbers(sub_account_id);
CREATE INDEX idx_sms_messages_sub_account ON public.sms_messages(sub_account_id);

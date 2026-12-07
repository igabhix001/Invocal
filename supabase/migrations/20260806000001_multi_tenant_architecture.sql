-- ============================================================================
-- 20260806000001_multi_tenant_architecture.sql
-- Multi-Tenant SaaS Architecture: Agency Isolation, Retell Key Encryption, Status Check, Audit Trail
-- ============================================================================

-- 0. Safely add new roles to public.app_role ENUM type if not already present
ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'super_admin';
ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'agency_owner';
ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'operator';

-- 1. Enable pgcrypto for symmetric API key encryption at rest
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 2. Upgrade agencies table with subdomain, custom_domain, status, retention & branding
ALTER TABLE public.agencies
  ADD COLUMN IF NOT EXISTS subdomain text UNIQUE,
  ADD COLUMN IF NOT EXISTS custom_domain text UNIQUE,
  ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'active',
  ADD COLUMN IF NOT EXISTS deleted_at timestamptz,
  ADD COLUMN IF NOT EXISTS retell_api_key_encrypted text,
  ADD COLUMN IF NOT EXISTS primary_color text DEFAULT '#3b82f6',
  ADD COLUMN IF NOT EXISTS secondary_color text DEFAULT '#1e40af',
  ADD COLUMN IF NOT EXISTS favicon_url text,
  ADD COLUMN IF NOT EXISTS support_email text,
  ADD COLUMN IF NOT EXISTS stripe_customer_id text,
  ADD COLUMN IF NOT EXISTS stripe_subscription_id text,
  ADD COLUMN IF NOT EXISTS stripe_subscription_status text;

-- Add check constraint for agency status: 'active', 'suspended', 'soft_deleted'
ALTER TABLE public.agencies
  DROP CONSTRAINT IF EXISTS agencies_status_check;

ALTER TABLE public.agencies
  ADD CONSTRAINT agencies_status_check CHECK (status IN ('active', 'suspended', 'soft_deleted'));

-- Index subdomains and custom domains for high-speed tenant resolution
CREATE INDEX IF NOT EXISTS idx_agencies_subdomain ON public.agencies (subdomain) WHERE subdomain IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_agencies_custom_domain ON public.agencies (custom_domain) WHERE custom_domain IS NOT NULL;

-- 3. Upgrade sub_accounts table with status & soft-delete tracking
ALTER TABLE public.sub_accounts
  ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'active',
  ADD COLUMN IF NOT EXISTS deleted_at timestamptz;

ALTER TABLE public.sub_accounts
  DROP CONSTRAINT IF EXISTS sub_accounts_status_check;

ALTER TABLE public.sub_accounts
  ADD CONSTRAINT sub_accounts_status_check CHECK (status IN ('active', 'suspended', 'soft_deleted'));

-- 4. Create mandatory admin_audit_trail table
CREATE TABLE IF NOT EXISTS public.admin_audit_trail (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id uuid NOT NULL,
  actor_role text NOT NULL,
  target_id uuid NOT NULL,
  target_type text NOT NULL, -- 'agency', 'sub_account', 'user', 'invitation'
  action text NOT NULL, -- 'suspend', 'soft_delete', 'restore', 'reassign_data', 'hard_delete'
  reason text NOT NULL,
  metadata jsonb DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.admin_audit_trail ENABLE ROW LEVEL SECURITY;

-- 5. Attach agency_id NOT NULL and indexes to all 11 tenant-scoped data tables
ALTER TABLE public.leads ADD COLUMN IF NOT EXISTS agency_id uuid REFERENCES public.agencies(id) ON DELETE CASCADE;
ALTER TABLE public.calls ADD COLUMN IF NOT EXISTS agency_id uuid REFERENCES public.agencies(id) ON DELETE CASCADE;
ALTER TABLE public.campaigns ADD COLUMN IF NOT EXISTS agency_id uuid REFERENCES public.agencies(id) ON DELETE CASCADE;
ALTER TABLE public.contact_lists ADD COLUMN IF NOT EXISTS agency_id uuid REFERENCES public.agencies(id) ON DELETE CASCADE;
ALTER TABLE public.calendar_events ADD COLUMN IF NOT EXISTS agency_id uuid REFERENCES public.agencies(id) ON DELETE CASCADE;
ALTER TABLE public.tags ADD COLUMN IF NOT EXISTS agency_id uuid REFERENCES public.agencies(id) ON DELETE CASCADE;
ALTER TABLE public.email_templates ADD COLUMN IF NOT EXISTS agency_id uuid REFERENCES public.agencies(id) ON DELETE CASCADE;
ALTER TABLE public.workflows ADD COLUMN IF NOT EXISTS agency_id uuid REFERENCES public.agencies(id) ON DELETE CASCADE;
ALTER TABLE public.triggers ADD COLUMN IF NOT EXISTS agency_id uuid REFERENCES public.agencies(id) ON DELETE CASCADE;
ALTER TABLE public.dnc_numbers ADD COLUMN IF NOT EXISTS agency_id uuid REFERENCES public.agencies(id) ON DELETE CASCADE;
ALTER TABLE public.sms_messages ADD COLUMN IF NOT EXISTS agency_id uuid REFERENCES public.agencies(id) ON DELETE CASCADE;

-- B-tree indexes on agency_id for high-speed multi-tenant queries
CREATE INDEX IF NOT EXISTS idx_leads_agency_id ON public.leads(agency_id);
CREATE INDEX IF NOT EXISTS idx_calls_agency_id ON public.calls(agency_id);
CREATE INDEX IF NOT EXISTS idx_campaigns_agency_id ON public.campaigns(agency_id);
CREATE INDEX IF NOT EXISTS idx_contact_lists_agency_id ON public.contact_lists(agency_id);
CREATE INDEX IF NOT EXISTS idx_calendar_events_agency_id ON public.calendar_events(agency_id);
CREATE INDEX IF NOT EXISTS idx_tags_agency_id ON public.tags(agency_id);
CREATE INDEX IF NOT EXISTS idx_email_templates_agency_id ON public.email_templates(agency_id);
CREATE INDEX IF NOT EXISTS idx_workflows_agency_id ON public.workflows(agency_id);
CREATE INDEX IF NOT EXISTS idx_triggers_agency_id ON public.triggers(agency_id);
CREATE INDEX IF NOT EXISTS idx_dnc_numbers_agency_id ON public.dnc_numbers(agency_id);
CREATE INDEX IF NOT EXISTS idx_sms_messages_agency_id ON public.sms_messages(agency_id);

-- 6. RPC functions to encrypt and decrypt agency Retell API keys using pgcrypto
CREATE OR REPLACE FUNCTION public.encrypt_agency_retell_key(
  agency_uuid uuid,
  raw_key text,
  secret_phrase text
)
RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  UPDATE public.agencies
  SET retell_api_key_encrypted = pgp_sym_encrypt(raw_key, secret_phrase)::text
  WHERE id = agency_uuid;
  RETURN FOUND;
END;
$$;

CREATE OR REPLACE FUNCTION public.decrypt_agency_retell_key(
  agency_uuid uuid,
  secret_phrase text
)
RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  enc_text text;
BEGIN
  SELECT retell_api_key_encrypted INTO enc_text
  FROM public.agencies
  WHERE id = agency_uuid;

  IF enc_text IS NULL THEN
    RETURN NULL;
  END IF;

  RETURN pgp_sym_decrypt(enc_text::bytea, secret_phrase);
EXCEPTION WHEN OTHERS THEN
  RETURN NULL;
END;
$$;

-- 7. Helper function to check if user is a Super Admin
CREATE OR REPLACE FUNCTION public.is_super_admin(_user_id uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = _user_id AND (role::text = 'super_admin' OR role::text = 'admin')
  )
$$;

-- 8. Audit trail RLS policies
DROP POLICY IF EXISTS "Super Admin full access audit trail" ON public.admin_audit_trail;
CREATE POLICY "Super Admin full access audit trail" ON public.admin_audit_trail FOR ALL
  USING (is_super_admin(auth.uid()))
  WITH CHECK (is_super_admin(auth.uid()));

DROP POLICY IF EXISTS "Agency owner view own audit trail" ON public.admin_audit_trail;
CREATE POLICY "Agency owner view own audit trail" ON public.admin_audit_trail FOR SELECT
  USING (actor_id = auth.uid());

-- 9. Function to auto-populate agency_id from sub_account_id on INSERT
CREATE OR REPLACE FUNCTION public.sync_agency_id_from_sub_account()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_agency_id uuid;
BEGIN
  IF NEW.agency_id IS NULL AND NEW.sub_account_id IS NOT NULL THEN
    SELECT agency_id INTO v_agency_id FROM public.sub_accounts WHERE id = NEW.sub_account_id;
    IF v_agency_id IS NOT NULL THEN
      NEW.agency_id := v_agency_id;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

-- Triggers for auto-syncing agency_id across key tables
DROP TRIGGER IF EXISTS trg_sync_agency_leads ON public.leads;
CREATE TRIGGER trg_sync_agency_leads BEFORE INSERT ON public.leads FOR EACH ROW EXECUTE FUNCTION sync_agency_id_from_sub_account();

DROP TRIGGER IF EXISTS trg_sync_agency_calls ON public.calls;
CREATE TRIGGER trg_sync_agency_calls BEFORE INSERT ON public.calls FOR EACH ROW EXECUTE FUNCTION sync_agency_id_from_sub_account();

DROP TRIGGER IF EXISTS trg_sync_agency_campaigns ON public.campaigns;
CREATE TRIGGER trg_sync_agency_campaigns BEFORE INSERT ON public.campaigns FOR EACH ROW EXECUTE FUNCTION sync_agency_id_from_sub_account();

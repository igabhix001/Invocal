-- ============================================
-- MULTI-TENANCY: Organizations & Members
-- ============================================
-- This migration adds multi-tenant support to the CRM
-- Each organization has isolated data and their own API keys

-- 1. Create organizations table
CREATE TABLE IF NOT EXISTS public.organizations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  slug TEXT UNIQUE NOT NULL,
  logo_url TEXT,
  primary_color TEXT DEFAULT '#3B82F6',
  secondary_color TEXT DEFAULT '#1E40AF',
  
  -- Settings stored as JSONB for flexibility
  settings JSONB DEFAULT '{
    "timezone": "America/New_York",
    "date_format": "MM/DD/YYYY",
    "business_hours": {"start": "09:00", "end": "17:00"},
    "auto_follow_up": true,
    "call_recording": true
  }'::jsonb,
  
  -- API keys for external services (encrypted at rest by Supabase)
  api_keys JSONB DEFAULT '{}'::jsonb,
  
  -- Subscription info
  subscription_tier TEXT DEFAULT 'trial' CHECK (subscription_tier IN ('trial', 'starter', 'growth', 'business', 'enterprise')),
  subscription_status TEXT DEFAULT 'active' CHECK (subscription_status IN ('active', 'past_due', 'cancelled', 'paused')),
  trial_ends_at TIMESTAMPTZ DEFAULT (now() + interval '14 days'),
  
  -- Usage limits based on tier
  max_users INTEGER DEFAULT 3,
  max_leads INTEGER DEFAULT 1000,
  max_calls_per_month INTEGER DEFAULT 500,
  max_sms_per_month INTEGER DEFAULT 1000,
  
  -- Usage tracking
  current_month_calls INTEGER DEFAULT 0,
  current_month_sms INTEGER DEFAULT 0,
  usage_reset_at TIMESTAMPTZ DEFAULT date_trunc('month', now()) + interval '1 month',
  
  -- Metadata
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 2. Create organization members table
CREATE TABLE IF NOT EXISTS public.organization_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role TEXT NOT NULL DEFAULT 'member' CHECK (role IN ('owner', 'admin', 'manager', 'member')),
  permissions JSONB DEFAULT '[]'::jsonb,
  invited_by UUID REFERENCES auth.users(id),
  invited_at TIMESTAMPTZ,
  joined_at TIMESTAMPTZ DEFAULT now(),
  is_active BOOLEAN DEFAULT true,
  UNIQUE(org_id, user_id)
);

-- 3. Create organization invites table
CREATE TABLE IF NOT EXISTS public.organization_invites (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'member',
  invited_by UUID NOT NULL REFERENCES auth.users(id),
  token TEXT UNIQUE NOT NULL DEFAULT replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
  expires_at TIMESTAMPTZ NOT NULL DEFAULT (now() + interval '7 days'),
  accepted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 4. Enable RLS
ALTER TABLE public.organizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.organization_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.organization_invites ENABLE ROW LEVEL SECURITY;

-- 5. Create helper function to get user's org IDs
CREATE OR REPLACE FUNCTION public.get_user_org_ids()
RETURNS SETOF UUID
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT org_id FROM public.organization_members 
  WHERE user_id = auth.uid() AND is_active = true;
$$;

-- 6. Create helper function to get user's primary org
CREATE OR REPLACE FUNCTION public.get_user_primary_org_id()
RETURNS UUID
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT org_id FROM public.organization_members 
  WHERE user_id = auth.uid() AND is_active = true
  ORDER BY joined_at ASC
  LIMIT 1;
$$;

-- 7. Create helper function to check org membership
CREATE OR REPLACE FUNCTION public.is_org_member(_org_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.organization_members 
    WHERE org_id = _org_id AND user_id = auth.uid() AND is_active = true
  );
$$;

-- 8. Create helper function to check org admin
CREATE OR REPLACE FUNCTION public.is_org_admin(_org_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.organization_members 
    WHERE org_id = _org_id 
    AND user_id = auth.uid() 
    AND is_active = true
    AND role IN ('owner', 'admin')
  );
$$;

-- 9. RLS Policies for organizations
CREATE POLICY "Users can view their organizations"
ON public.organizations FOR SELECT
USING (id IN (SELECT public.get_user_org_ids()));

CREATE POLICY "Admins can update their organizations"
ON public.organizations FOR UPDATE
USING (public.is_org_admin(id));

CREATE POLICY "Anyone can create an organization"
ON public.organizations FOR INSERT
WITH CHECK (auth.uid() IS NOT NULL);

-- 10. RLS Policies for organization_members
CREATE POLICY "Users can view members of their orgs"
ON public.organization_members FOR SELECT
USING (org_id IN (SELECT public.get_user_org_ids()));

CREATE POLICY "Admins can manage members"
ON public.organization_members FOR ALL
USING (public.is_org_admin(org_id));

-- 11. RLS Policies for organization_invites
CREATE POLICY "Admins can manage invites"
ON public.organization_invites FOR ALL
USING (public.is_org_admin(org_id));

CREATE POLICY "Invitees can view their invites"
ON public.organization_invites FOR SELECT
USING (email = auth.jwt()->>'email');

-- 12. Trigger to update updated_at
CREATE TRIGGER update_organizations_updated_at
BEFORE UPDATE ON public.organizations
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- 13. Function to auto-create org on first user signup
CREATE OR REPLACE FUNCTION public.handle_new_user_org()
RETURNS TRIGGER AS $$
DECLARE
  new_org_id UUID;
  user_name TEXT;
BEGIN
  -- Get user's name from metadata
  user_name := COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.email);
  
  -- Create a personal organization for the user
  INSERT INTO public.organizations (name, slug)
  VALUES (
    user_name || '''s Organization',
    LOWER(REPLACE(REPLACE(user_name, ' ', '-'), '''', '')) || '-' || SUBSTRING(NEW.id::text, 1, 8)
  )
  RETURNING id INTO new_org_id;
  
  -- Add user as owner
  INSERT INTO public.organization_members (org_id, user_id, role)
  VALUES (new_org_id, NEW.id, 'owner');
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- 14. Trigger for auto org creation
DROP TRIGGER IF EXISTS on_auth_user_created_org ON auth.users;
CREATE TRIGGER on_auth_user_created_org
AFTER INSERT ON auth.users
FOR EACH ROW EXECUTE FUNCTION public.handle_new_user_org();

-- 15. Function to reset monthly usage
CREATE OR REPLACE FUNCTION public.reset_org_monthly_usage()
RETURNS void AS $$
BEGIN
  UPDATE public.organizations
  SET 
    current_month_calls = 0,
    current_month_sms = 0,
    usage_reset_at = date_trunc('month', now()) + interval '1 month'
  WHERE usage_reset_at <= now();
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 16. Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_org_members_user_id ON public.organization_members(user_id);
CREATE INDEX IF NOT EXISTS idx_org_members_org_id ON public.organization_members(org_id);
CREATE INDEX IF NOT EXISTS idx_organizations_slug ON public.organizations(slug);
CREATE INDEX IF NOT EXISTS idx_org_invites_email ON public.organization_invites(email);
CREATE INDEX IF NOT EXISTS idx_org_invites_token ON public.organization_invites(token);

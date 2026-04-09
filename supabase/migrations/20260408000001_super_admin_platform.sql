-- ============================================
-- SUPER ADMIN / PLATFORM ADMIN SUPPORT
-- ============================================
-- Adds a platform_admins table for the SaaS owner
-- to manage all organizations from a central portal.

-- 1. Platform admins table (only YOU / your team)
CREATE TABLE IF NOT EXISTS public.platform_admins (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  added_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(user_id)
);

ALTER TABLE public.platform_admins ENABLE ROW LEVEL SECURITY;

-- Only platform admins can see the table
CREATE POLICY "Platform admins can view list" ON public.platform_admins
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM public.platform_admins pa WHERE pa.user_id = auth.uid())
  );

-- Only existing platform admins can insert new ones
CREATE POLICY "Platform admins can add others" ON public.platform_admins
  FOR INSERT WITH CHECK (
    EXISTS (SELECT 1 FROM public.platform_admins pa WHERE pa.user_id = auth.uid())
  );

-- 2. Helper function: is_platform_admin()
CREATE OR REPLACE FUNCTION public.is_platform_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.platform_admins WHERE user_id = auth.uid()
  );
$$;

-- 3. Add is_active column to organizations if not exists
ALTER TABLE public.organizations ADD COLUMN IF NOT EXISTS is_active BOOLEAN DEFAULT true;

-- 4. Platform-level view: all organizations with stats
-- (only accessible to platform admins via service role)
CREATE OR REPLACE VIEW public.platform_org_stats AS
SELECT
  o.id,
  o.name,
  o.slug,
  o.subscription_tier,
  o.is_active,
  o.created_at,
  o.max_users,
  o.max_leads,
  o.max_calls_per_month,
  o.max_sms_per_month,
  o.current_month_calls,
  o.current_month_sms,
  (SELECT COUNT(*) FROM public.organization_members om WHERE om.org_id = o.id AND om.is_active = true) AS member_count,
  (SELECT COUNT(*) FROM public.leads l WHERE l.org_id = o.id) AS lead_count,
  (SELECT COUNT(*) FROM public.calls c WHERE c.org_id = o.id) AS call_count,
  (SELECT u.email FROM auth.users u
   INNER JOIN public.organization_members om ON om.user_id = u.id
   WHERE om.org_id = o.id AND om.role = 'owner'
   LIMIT 1) AS owner_email
FROM public.organizations o;

-- 4. Subscription tier config table (for pricing plans)
CREATE TABLE IF NOT EXISTS public.subscription_plans (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  price_monthly NUMERIC(10,2) NOT NULL DEFAULT 0,
  price_yearly NUMERIC(10,2) NOT NULL DEFAULT 0,
  max_users INTEGER NOT NULL DEFAULT 3,
  max_leads INTEGER NOT NULL DEFAULT 1000,
  max_calls_per_month INTEGER NOT NULL DEFAULT 500,
  max_sms_per_month INTEGER NOT NULL DEFAULT 1000,
  features JSONB DEFAULT '[]',
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT now()
);

ALTER TABLE public.subscription_plans ENABLE ROW LEVEL SECURITY;

-- Anyone can read plans (for pricing page)
CREATE POLICY "Anyone can view active plans" ON public.subscription_plans
  FOR SELECT USING (is_active = true);

-- Only platform admins can manage plans
CREATE POLICY "Platform admins manage plans" ON public.subscription_plans
  FOR ALL USING (public.is_platform_admin());

-- 5. Seed default subscription plans
INSERT INTO public.subscription_plans (id, name, price_monthly, price_yearly, max_users, max_leads, max_calls_per_month, max_sms_per_month, features) VALUES
  ('trial',      'Free Trial',  0,      0,      3,   1000,  500,   1000,  '["AI voice calling", "SMS", "Basic analytics", "14-day trial"]'),
  ('starter',    'Starter',     99,     990,    3,   1000,  500,   1000,  '["AI voice calling", "SMS", "Email", "Basic analytics", "1 AI agent"]'),
  ('growth',     'Growth',      249,    2490,   10,  10000, 2000,  5000,  '["Everything in Starter", "10 users", "Advanced analytics", "Workflows", "3 AI agents"]'),
  ('business',   'Business',    499,    4990,   25,  50000, 10000, 20000, '["Everything in Growth", "25 users", "Custom branding", "API access", "Priority support"]'),
  ('enterprise', 'Enterprise',  0,      0,      999, 999999,99999, 99999, '["Everything in Business", "Unlimited users", "Dedicated support", "Custom integrations", "SLA"]')
ON CONFLICT (id) DO UPDATE SET
  price_monthly = EXCLUDED.price_monthly,
  price_yearly = EXCLUDED.price_yearly,
  max_users = EXCLUDED.max_users,
  max_leads = EXCLUDED.max_leads,
  max_calls_per_month = EXCLUDED.max_calls_per_month,
  max_sms_per_month = EXCLUDED.max_sms_per_month,
  features = EXCLUDED.features;

-- 6. Audit log for platform admin actions
CREATE TABLE IF NOT EXISTS public.platform_audit_log (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_user_id UUID REFERENCES auth.users(id),
  action TEXT NOT NULL,
  target_type TEXT,
  target_id TEXT,
  details JSONB,
  created_at TIMESTAMPTZ DEFAULT now()
);

ALTER TABLE public.platform_audit_log ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Platform admins view audit log" ON public.platform_audit_log
  FOR SELECT USING (public.is_platform_admin());

CREATE POLICY "Platform admins insert audit log" ON public.platform_audit_log
  FOR INSERT WITH CHECK (public.is_platform_admin());

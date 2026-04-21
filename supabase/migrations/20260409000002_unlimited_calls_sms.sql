-- ============================================
-- REMOVE CALL/SMS LIMITS (UNLIMITED USAGE)
-- ============================================
-- Set max_calls_per_month and max_sms_per_month to -1 for unlimited

-- Update subscription_plans to have unlimited calls/SMS
UPDATE public.subscription_plans SET
  max_calls_per_month = -1,
  max_sms_per_month = -1
WHERE id IN ('trial', 'starter', 'growth', 'business', 'enterprise');

-- Update existing organizations to have unlimited calls/SMS
UPDATE public.organizations SET
  max_calls_per_month = -1,
  max_sms_per_month = -1;

-- Update the default values for new organizations
ALTER TABLE public.organizations 
  ALTER COLUMN max_calls_per_month SET DEFAULT -1,
  ALTER COLUMN max_sms_per_month SET DEFAULT -1;

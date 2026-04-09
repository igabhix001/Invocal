-- ============================================
-- REGISTER YOURSELF AS PLATFORM ADMIN
-- ============================================
-- Run this in your Supabase SQL Editor:
-- https://supabase.com/dashboard/project/lvclhlgosazhtqkwpiqa/sql/new
--
-- Step 1: Find your user ID
SELECT id, email FROM auth.users WHERE email = 'YOUR_EMAIL_HERE';

-- Step 2: Insert yourself as platform admin
-- Replace 'YOUR_USER_ID' with the UUID from step 1
INSERT INTO public.platform_admins (user_id, email)
VALUES ('YOUR_USER_ID', 'YOUR_EMAIL_HERE')
ON CONFLICT (user_id) DO NOTHING;

-- Step 3: Verify
SELECT * FROM public.platform_admins;

-- ============================================
-- QUICK ONE-LINER (replace email):
-- ============================================
INSERT INTO public.platform_admins (user_id, email)
SELECT id, email FROM auth.users WHERE email = 'YOUR_EMAIL_HERE'
ON CONFLICT (user_id) DO NOTHING;

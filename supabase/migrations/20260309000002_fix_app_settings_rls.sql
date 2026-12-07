-- Fix RLS policies for app_settings table to allow authenticated users to update settings

-- Drop existing policies if any
DROP POLICY IF EXISTS "Allow authenticated users to read app_settings" ON public.app_settings;
DROP POLICY IF EXISTS "Allow authenticated users to insert app_settings" ON public.app_settings;
DROP POLICY IF EXISTS "Allow authenticated users to update app_settings" ON public.app_settings;
DROP POLICY IF EXISTS "Allow authenticated users to delete app_settings" ON public.app_settings;

-- Create comprehensive RLS policies for app_settings
CREATE POLICY "Allow authenticated users to read app_settings"
ON public.app_settings
FOR SELECT
TO authenticated
USING (true);

CREATE POLICY "Allow authenticated users to insert app_settings"
ON public.app_settings
FOR INSERT
TO authenticated
WITH CHECK (true);

CREATE POLICY "Allow authenticated users to update app_settings"
ON public.app_settings
FOR UPDATE
TO authenticated
USING (true)
WITH CHECK (true);

CREATE POLICY "Allow authenticated users to delete app_settings"
ON public.app_settings
FOR DELETE
TO authenticated
USING (true);

-- Also allow service role full access
CREATE POLICY "Allow service role full access to app_settings"
ON public.app_settings
FOR ALL
TO service_role
USING (true)
WITH CHECK (true);

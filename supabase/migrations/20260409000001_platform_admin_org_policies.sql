-- ============================================
-- PLATFORM ADMIN: Full Organization Access
-- ============================================
-- Allows platform admins to manage ALL organizations

-- 1. Platform admins can view ALL organizations
CREATE POLICY "Platform admins can view all organizations"
ON public.organizations FOR SELECT
USING (public.is_platform_admin());

-- 2. Platform admins can create organizations
CREATE POLICY "Platform admins can create organizations"
ON public.organizations FOR INSERT
WITH CHECK (public.is_platform_admin());

-- 3. Platform admins can update ALL organizations
CREATE POLICY "Platform admins can update all organizations"
ON public.organizations FOR UPDATE
USING (public.is_platform_admin());

-- 4. Platform admins can delete organizations
CREATE POLICY "Platform admins can delete organizations"
ON public.organizations FOR DELETE
USING (public.is_platform_admin());

-- 5. Platform admins can view ALL organization members
CREATE POLICY "Platform admins can view all members"
ON public.organization_members FOR SELECT
USING (public.is_platform_admin());

-- 6. Platform admins can manage ALL organization members
CREATE POLICY "Platform admins can manage all members"
ON public.organization_members FOR ALL
USING (public.is_platform_admin());

-- 7. Platform admins can view ALL organization invites
CREATE POLICY "Platform admins can view all invites"
ON public.organization_invites FOR SELECT
USING (public.is_platform_admin());

-- 8. Platform admins can manage ALL organization invites
CREATE POLICY "Platform admins can manage all invites"
ON public.organization_invites FOR ALL
USING (public.is_platform_admin());

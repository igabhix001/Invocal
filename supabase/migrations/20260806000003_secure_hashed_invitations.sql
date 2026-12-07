-- ============================================================================
-- 20260806000003_secure_hashed_invitations.sql
-- Cryptographically Secure Single-Use Hashed Invitations Schema & RPCs
-- ============================================================================

-- 0. Safely add new roles to public.app_role ENUM type if not already present
ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'super_admin';
ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'agency_owner';
ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'operator';

-- 1. Upgrade team_invitations table with token_hash, agency_id, sub_account_id, expires_at, status
ALTER TABLE public.team_invitations
  ADD COLUMN IF NOT EXISTS token_hash text,
  ADD COLUMN IF NOT EXISTS agency_id uuid REFERENCES public.agencies(id) ON DELETE CASCADE,
  ADD COLUMN IF NOT EXISTS sub_account_id uuid REFERENCES public.sub_accounts(id) ON DELETE CASCADE;

-- Ensure token_hash has unique index
CREATE UNIQUE INDEX IF NOT EXISTS idx_team_invitations_token_hash ON public.team_invitations(token_hash) WHERE token_hash IS NOT NULL;

-- Update status check constraint to include 'pending', 'used', 'revoked', 'expired'
ALTER TABLE public.team_invitations
  DROP CONSTRAINT IF EXISTS team_invitations_status_check;

ALTER TABLE public.team_invitations
  ADD CONSTRAINT team_invitations_status_check CHECK (status IN ('pending', 'used', 'revoked', 'expired'));

-- Index for lookup and expiration cleanup
CREATE INDEX IF NOT EXISTS idx_team_invitations_lookup ON public.team_invitations(status, expires_at);
CREATE INDEX IF NOT EXISTS idx_team_invitations_agency ON public.team_invitations(agency_id);

-- 2. RPC to create a secure invitation (stored as SHA-256 token hash)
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
AS $$
DECLARE
  v_invite_id uuid;
BEGIN
  -- Insert secure invitation record storing ONLY the token_hash (never raw token)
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
    p_agency_id,
    p_sub_account_id,
    p_token_hash,
    p_inviter_id,
    'pending',
    now() + interval '72 hours',
    now()
  )
  RETURNING id INTO v_invite_id;

  -- Log in admin audit trail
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
    'inviter',
    v_invite_id,
    'invitation',
    'restore',
    'Issued single-use hashed invite link (72h expiration)',
    jsonb_build_object(
      'invited_email', p_email,
      'role', p_role,
      'agency_id', p_agency_id,
      'sub_account_id', p_sub_account_id
    )
  );

  RETURN v_invite_id;
END;
$$;

-- 3. Atomic Single-Use Token Redemption RPC (redeem_secure_invitation)
CREATE OR REPLACE FUNCTION public.redeem_secure_invitation(
  p_token_hash text,
  p_user_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_invite record;
BEGIN
  -- 1. Find invitation matching token_hash FOR UPDATE (row lock to prevent concurrent double-use)
  SELECT * INTO v_invite
  FROM public.team_invitations
  WHERE token_hash = p_token_hash
  FOR UPDATE;

  -- 2. Validate existence
  IF v_invite.id IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'INVALID_INVITE', 'message', 'Invitation link is invalid or does not exist.');
  END IF;

  -- 3. Validate status
  IF v_invite.status = 'used' THEN
    RETURN jsonb_build_object('success', false, 'error', 'ALREADY_USED', 'message', 'This invitation link has already been used.');
  ELSIF v_invite.status = 'revoked' THEN
    RETURN jsonb_build_object('success', false, 'error', 'REVOKED', 'message', 'This invitation has been revoked by an administrator.');
  ELSIF v_invite.status != 'pending' THEN
    RETURN jsonb_build_object('success', false, 'error', 'INVALID_STATUS', 'message', 'Invitation is no longer active.');
  END IF;

  -- 4. Validate expiration (72h limit)
  IF v_invite.expires_at < now() THEN
    UPDATE public.team_invitations SET status = 'expired' WHERE id = v_invite.id;
    RETURN jsonb_build_object('success', false, 'error', 'EXPIRED', 'message', 'This invitation link has expired (72 hour limit). Please request a new invite.');
  END IF;

  -- 5. Mark invitation as USED immediately (atomic single-use dead token)
  UPDATE public.team_invitations
  SET status = 'used'
  WHERE id = v_invite.id;

  -- 6. Grant sub-account membership if sub_account_id is attached
  IF v_invite.sub_account_id IS NOT NULL THEN
    INSERT INTO public.sub_account_members (
      sub_account_id,
      user_id,
      role
    ) VALUES (
      v_invite.sub_account_id,
      p_user_id,
      v_invite.role
    )
    ON CONFLICT (sub_account_id, user_id) DO UPDATE SET role = EXCLUDED.role;
  END IF;

  -- 7. Grant user role in user_roles table
  IF v_invite.role IS NOT NULL THEN
    INSERT INTO public.user_roles (
      user_id,
      role
    ) VALUES (
      p_user_id,
      v_invite.role::public.app_role
    )
    ON CONFLICT (user_id, role) DO NOTHING;
  END IF;

  -- 8. Audit log redemption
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

-- 4. Revoke Invitation RPC
CREATE OR REPLACE FUNCTION public.revoke_secure_invitation(
  p_invite_id uuid,
  p_revoker_id uuid
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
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
      'admin',
      p_invite_id,
      'invitation',
      'soft_delete',
      'Pending invitation revoked by admin',
      jsonb_build_object('invite_id', p_invite_id)
    );
    RETURN true;
  END IF;

  RETURN false;
END;
$$;

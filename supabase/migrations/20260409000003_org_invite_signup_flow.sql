CREATE OR REPLACE FUNCTION public.handle_new_user_org()
RETURNS TRIGGER AS $$
DECLARE
  matched_invite RECORD;
  new_org_id UUID;
  user_name TEXT;
  invite_role TEXT;
BEGIN
  SELECT *
  INTO matched_invite
  FROM public.organization_invites
  WHERE lower(email) = lower(NEW.email)
    AND accepted_at IS NULL
    AND expires_at > now()
  ORDER BY created_at ASC
  LIMIT 1;

  IF matched_invite.id IS NOT NULL THEN
    invite_role := CASE
      WHEN matched_invite.role IN ('owner', 'admin', 'manager', 'member') THEN matched_invite.role
      ELSE 'member'
    END;

    INSERT INTO public.organization_members (
      org_id,
      user_id,
      role,
      invited_by,
      invited_at,
      joined_at,
      is_active
    )
    VALUES (
      matched_invite.org_id,
      NEW.id,
      invite_role,
      matched_invite.invited_by,
      matched_invite.created_at,
      now(),
      true
    )
    ON CONFLICT (org_id, user_id)
    DO UPDATE SET
      role = EXCLUDED.role,
      invited_by = EXCLUDED.invited_by,
      invited_at = EXCLUDED.invited_at,
      joined_at = now(),
      is_active = true;

    UPDATE public.organization_invites
    SET accepted_at = now()
    WHERE id = matched_invite.id;

    RETURN NEW;
  END IF;

  user_name := COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.email);

  INSERT INTO public.organizations (name, slug)
  VALUES (
    user_name || '''s Organization',
    LOWER(REPLACE(REPLACE(user_name, ' ', '-'), '''', '')) || '-' || SUBSTRING(NEW.id::text, 1, 8)
  )
  RETURNING id INTO new_org_id;

  INSERT INTO public.organization_members (org_id, user_id, role)
  VALUES (new_org_id, NEW.id, 'owner');

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

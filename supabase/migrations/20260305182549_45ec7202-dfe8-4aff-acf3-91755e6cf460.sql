
-- Ring groups table
CREATE TABLE public.ring_groups (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  strategy text NOT NULL DEFAULT 'simultaneous',
  description text DEFAULT '',
  is_active boolean NOT NULL DEFAULT true,
  user_id uuid NOT NULL,
  sub_account_id uuid REFERENCES public.sub_accounts(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.ring_groups ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users manage own ring groups" ON public.ring_groups
  FOR ALL TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "Admins view all ring groups" ON public.ring_groups
  FOR SELECT TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role));

-- Ring group members table
CREATE TABLE public.ring_group_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ring_group_id uuid NOT NULL REFERENCES public.ring_groups(id) ON DELETE CASCADE,
  member_user_id uuid NOT NULL,
  priority integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(ring_group_id, member_user_id)
);

ALTER TABLE public.ring_group_members ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Ring group owner manages members" ON public.ring_group_members
  FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.ring_groups rg WHERE rg.id = ring_group_id AND rg.user_id = auth.uid()))
  WITH CHECK (EXISTS (SELECT 1 FROM public.ring_groups rg WHERE rg.id = ring_group_id AND rg.user_id = auth.uid()));

CREATE POLICY "Admins view all ring group members" ON public.ring_group_members
  FOR SELECT TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role));

-- Agent status table
CREATE TABLE public.agent_status (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE,
  status text NOT NULL DEFAULT 'offline',
  last_seen_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.agent_status ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users manage own status" ON public.agent_status
  FOR ALL TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "All authenticated can view status" ON public.agent_status
  FOR SELECT TO authenticated
  USING (true);

-- Enable realtime for agent_status
ALTER PUBLICATION supabase_realtime ADD TABLE public.agent_status;
